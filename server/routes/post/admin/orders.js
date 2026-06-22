

const DBManager = require("../../../lib/data");
const express = require('express');
const { verify } = require("../../../lib");

/**
 * @param {express.Request} req
 * @param {express.Response} res
 * @param {DBManager} db
 */
module.exports = (req, res, db) => {

    const token = req.body['authtoken'];

    db.isValidAdminToken((user) => {

        let orders = db.getOrders();
        const products = orders.map(order => order.cart.map(item => item.productID)).flat()
            .filter(c => !!db.getProduct(c))
            .map(id => db.getProduct(id));

        // filter orders by the order that it's cart has at least one product that is not available
        orders = orders.filter(order =>
            order.cart.some(item => !!db.getProduct(item.productID))
        );

        db.markAllOrdersAsRead(user);

        return res.status(200).json({
            status: 200,
            success: true,
            reason: 'ACCESS_GRANTED',
            orders,
            products
        })

    }, token, res);

}
