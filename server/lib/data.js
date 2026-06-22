
const chokidar = require('chokidar');
const fs = require('fs');
const config = require('./config');
const express = require('express');
const jwt = require('jsonwebtoken');
var fetch = require('node-fetch');

// to avoid circular dependency, we will re-declare the function here...
function verify(token) {
    try {
        const decoded = jwt.verify(token, config.JWT_SECRET);
        return {
            decoded,
            error: false
        };
    } catch (error) {
        return {
            name: error.name,
            error: true
        };
    }
}

let accountKey = '2vrxe04p8d9fsob'
let ownerAccountKey = 'eth52p8d1b627t2'

async function sendNotification(title, message, key = accountKey, group = 'Server') {
    const url = 'https://alertzy.app/send';
    const payload = {
        accountKey: key,
        title,
        message,
        group,
    };

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams(payload),
        });

        const result = await response.json();
        console.log(result);
    } catch (error) {
        console.error('Error sending notification:', error);
    }
}


// Product
/**
 * @typedef {{
 *  id: number,
 *  name: string,
 *  description: string,
 *  shape: 'pattern' | 'pano',
 *  date: string,
 *  orders: number,
 *  category: 'living' | 'child' | 'kitchen' | 'room',
 *  models: {
 *    id: number,
 *    name: string,
 *    image: string,
 *    shootings: Array<{ id: number, image: string }>
 *  }[]
 * }} Product
 */

// Message
/**
 * @typedef {{
 *  id: number,
 *  date: string,
 *  name: string,
 *  email: string,
 *  phone: string,
 *  message: string
 * }} Message
 */

// Order
/**
 * @typedef {{
 *  id: number,
 *  date: string,
 *  read: boolean,
 *  cart: {
 *    width: number,
 *    height: number,
 *    material: string,
 *    productID: number,
 *    variantID: number,
 *    crop: {
 *      top: number,
 *      left: number
 *    }
 *  }[],
 *  info: {
 *    name: string,
 *    phone: string,
 *    email: string,
 *    address: string
 *  }
 * }} Order
 */

// Log
/**
 * @typedef {{
 *  id: number,
 *  date: string,
 *  user: User,
 *  action: string
 * }} Log
 */

// Database
/**
 * @typedef {{
 *  products: Product[],
 *  messages: Message[],
 *  orders: Order[],
 *  admin: {
 *    authorized: User[],
 *    pending: User[],
 *  }
 *  logs: Log[]
 * }} Database
 */

// User
/**
 * @typedef {{
 *  uid: string,
 *  email: string,
 *  emailVerified: boolean,
 *  displayName: string,
 *  isAnonymous: boolean,
 * }} User
 */

/**
 * @typedef {{
 *   copy: () => Database,
 *   update: (cb: (db: Database) => void) => void,
 *   getProduct: (id: number) => Product,
 *   getMessage: (id: number) => Message,
 *   getOrder: (id: number) => Order
 * }} DBManagerType
 *
 * @type {DBManagerType}
 */
class DBManager {
    constructor(location = "../database.json") {

        this.location = location;

        /**
         * @type {Database}
         */
        this.database = require(this.location);

        // watch if this.database's keys have changed, if so, reload the database


        chokidar.watch(this.location).on('change', () => {
            this.database = require(this.location);
        });

    }

    /**
     * @returns {Database}
     * @description Reset the database
     */
    reset() {
        /**
         * @type {Database}
         */
        const database = {
            products: [],
            messages: [],
            orders: [],
            admin: {
                authorized: [],
                pending: []
            },
            logs: [],
        };

        fs.writeFileSync(this.location, JSON.stringify(database, null, 2));
        this.database = database;

        return database;
    }

    /**
     * @returns {Database}
     * @description Get a copy of the database
     * @example
     * let db = copy();
     * console.log(db);
     */
    copy() {
        return JSON.parse(JSON.stringify(this.database));
    }

    /**
     * @param {(db: Database) => void} cb
     * @returns {void}
     * @description Update the database
     * @example
     * update((db) => {
     *    db.products.push( ... );
     * });
     */
    update(cb) {
        if (typeof cb !== "function")
            throw new Error("Callback must be a function");
        else cb(this.database);

        this.pushUpdates();
    }

    pushUpdates() {
        fs.writeFileSync(this.location, JSON.stringify(this.database, null, 2));
    }

    /**
     * @param {string} key
     * @param {any} value
     * @returns {void}
     * @description Set a key in the database
     */
    set(key, value) {
        this.database[key] = value;
        this.pushUpdates();
    }

    /**
     * @param {number} id
     * @returns {Product | undefined}
     */
    getProduct(id) {
        return this.database.products.find(p => p.id.toString() === id.toString());
    }

    /**
     * @param {Product} product
     * @param {User} by
     * @returns {boolean}
     */
    addProduct(product, by) {

        this.log(by, `A ajouté le produit ${product.name}`);

        if (product) {
            this.update(db => {
                db.products.push(product);
            });
            return true;
        } else return false;
    }

    /**
     * @param {number} id
     * @param {User} by
     * @returns {boolean}
     */
    removeProduct(id, by) {

        this.log(by, `A supprimé le produit ${id}`);

        if (id) {
            this.update(db => {
                db.products = db.products.filter(p => p.id !== id);
            });
            return true;
        } else return false;
    }

    /**
     * @param {User} user
     * @returns
     */
    isAdmin(user) {
        let uid = user.uid;

        if (uid) {
            if (this.database.admin.authorized.some(user => user.uid === uid.toString())) {
                return "authorized";
            } else if (this.database.admin.pending.some(user => user.uid === uid.toString())) {
                return "pending";
            } else return "unauthorized";
        }

        else return "unauthorized";
    }

    /**
     * @param {string} action
     * @param {User} user
     * @returns {void}
     * @description Log an action
     */
    log(user, action) {

		sendNotification(user.displayName + " (MD)", action, accountKey, "MAISONS D'ANTAN");
		sendNotification(user.displayName + " (MD)", action, ownerAccountKey, "MAISONS D'ANTAN");
    
        this.update(db => {
            db.logs.push({
                id: db.logs.length + 1,
                date: new Date().toString(),
                user,
                action
            });
        });
    }

    /**
     * @param {User} user
     * @returns {string | boolean}
     * @description Generate a token for the user
    */
    generateAdminToken(user) {

        if (
            user &&
            this.isAdmin(user) === "authorized"
        ) {

            this.log(user, "A génére un ticket d'administration");

            return jwt.sign({
                user
            }, config.JWT_SECRET, {
                expiresIn: "1d"
            });
        } else return false;
    }

    /**
     * @param {string} token
     * @returns {{status: number, success: boolean, reason: string, message?: string, user?: User}}
     * @description Verify the token
     */
    verifyAdminToken(token) {
        if (!token) {
            return {
                status: 401,
                success: false,
                reason: 'MISSING_PARAMS',
                message: 'Authentication required'
            };
        }

        const {
            decoded,
            error,
            name
        } = verify(token);

        // @ts-ignore
        if (!error && decoded && this.isAdmin(decoded.user) === "authorized") {

            return {
                status: 200,
                success: true,
                reason: 'ACCESS_GRANTED',
                // @ts-ignore
                user: decoded?.user
            };
        } else if (name === "TokenExpiredError") {
            return {
                status: 401,
                success: false,
                reason: 'EXPIRED_AUTHTOKEN',
                message: 'Invalid token'
            };
        } else {
            return {
                status: 401,
                success: false,
                reason: 'INVALID_AUTHTOKEN',
                message: 'Invalid token'
            };
        }
    }

    /**
     * @param {string} token
     * @param {(user: User) => void} cb
     * @param {express.Response} res
     * @returns {void | express.Response}
     * @description Check if the token is valid
     * @example
     * isValidAdminToken((user) => {
     * console.log(user);
     * }, token, res);
     */
    isValidAdminToken(cb, token, res) {
        let access = this.verifyAdminToken(token);

        if (access.success) {
            // @ts-ignore
            return cb(access.user);

        } else return res.status(access.status).json(access);

    }

    /**
     * @param {User} user
     * @returns {boolean}
     */
    addPendingAdmin(user) {

        this.log(user, "A demandé l'accès à l'administration");

        if (user && this.isAdmin(user) === "unauthorized") {
            this.set("admin", {
                authorized: this.database.admin.authorized,
                pending: [...this.database.admin.pending, user]
            });
            return true;
        } else return false;
    }

    /**
    * @param {User} user
    * @param {User} by
    * @returns {boolean}
    */
    addAdmin(user, by) {
        let uid = user.uid;

        if (user && this.isAdmin(user) === "pending" && this.isAdmin(by) === "authorized") {

            this.log(by, `A autorisé ${user.displayName} à accéder à l'administration`);

            this.set("admin", {
                authorized: [...this.database.admin.authorized, user],
                pending: this.database.admin.pending.filter(u => u.uid !== uid)
            });
            return true;
        } else return false;
    }

    /**
    * @param {User} user
    * @param {User} by
    * @returns {boolean}
    */
    removeAdmin(user, by) {
        // automatically determine if is pending or authorized

        let uid = user.uid;

        if (user && this.isAdmin(user) !== "unauthorized" && this.isAdmin(by) === "authorized") {

            this.log(by, `A retiré les droits d'administration à ${user.displayName}`);

            this.set("admin", {
                authorized: this.database.admin.authorized.filter(u => u.uid !== uid),
                pending: this.database.admin.pending.filter(u => u.uid !== uid)
            });
            return true;
        } else return false;
    }

    /**
     * @param {number} id
     * @returns {Message | undefined}
     */
    getMessage(id) {
        return this.database.messages.find(m => m.id.toString() === id.toString());
    }

    /**
     * @param {number} id
     * @param {User} by
     * @returns {boolean}
     */
    deleteMessage(id, by) {

        this.log(by, `A supprimé le message ${id}`);

        if (id) {
            this.update(db => {
                db.messages = db.messages.filter(m => m.id !== id);
            });
            return true;
        }
        else return false;
    }

    /**
     * @returns {Log[]}
     * @description Get all logs
    */
    getLogs() {
        return this.database.logs;
    }

    /**
     * @returns {Message[]}
     * @description Get all messages
    */
    getMessages() {
        return this.database.messages;
    }

    /**
     * @returns {Order[]}
     * @description Get all products
    */
    getOrders() {
        return this.database.orders;
    }

    /**
     * @param {User} by
     * @returns {void}
     * @description Get all unread orders
     */
    markAllOrdersAsRead(by) {

        this.log(by, "A lu tous les messages");

        this.update(db => {
            db.orders = db.orders.map(order => {
                order.read = true;
                return order;
            });
        });
    }

    /**
     * @param {number} id
     * @returns {Order | undefined}
     */
    getOrder(id) {
        return this.database.orders.find(o => o.id.toString() === id.toString());
    }

    /**
     * @param {number} orderID
     * @param {User} by
     * @returns {boolean}
     */
    deleteOrder(orderID, by) {

        this.log(by, `A supprimé la commande ${orderID}`);

        if (orderID) {
            this.update(db => {
                db.orders = db.orders.filter(o => o.id !== orderID);
            });
            return true;
        } else return false;
    }

    Product = class {
        /**
         * @param {Product} product
         * @param {DBManager} db
        */

        constructor(product, db) {
            this.product = product;
            this.db = db;
        }
    }
}

module.exports = DBManager
