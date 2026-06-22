
const { rateLimit } = require("express-rate-limit");

const cookieParser = require('cookie-parser');
const fileManager = require('express-file-manager');
const fileUpload = require('express-fileupload');
const bodyParser = require('body-parser');
const archiver = require('archiver');
const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const path = require('path');
const jwt = require("jsonwebtoken");
const fs = require('fs');

const DBManager = require("./data");
const Buffer = require('buffer').Buffer;
const config = require("./config");

function ranID(arrObj) {
    if (!Array.isArray(arrObj)) return Math.floor(Math.random() * 10000000);

    else {
        let randomID = ranID();
        let idArray = arrObj.map(obj => obj.id);
        while (idArray.includes(randomID)) {
            randomID = ranID();
        }
        return randomID;
    }
}

function appUse(app, listArr) {
    listArr.forEach(item => {
        app.use(item)
    })
}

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

function query(value, defValue) {
    return value?.toString() || defValue;
}

/**
 * @param {DBManager} db
 */
function filter(repeat, sort, shape, category, search, db) {
    let products = db.database.products;

    search = query(search, "");
    category = query(category, "all");
    shape = query(shape, "all");
    sort = query(sort, "date");

    search = search.trim();
    category = category.trim();
    shape = shape.trim();

    if (shape !== "all") {
        products = products.filter((p) => p.shape === shape);
    }


    if (category !== "all") {
        products = products.filter((p) => p.category === category);
    }


    if (search && search.length > 0) {
        products = products.filter((p) =>
            p.name.toLowerCase().includes(search.toLowerCase()),
        );
    }

    switch (sort) {
        case "name":
            products = products.sort((a, b) => a.name.localeCompare(b.name));
            break;
        case "date":
            products = products.sort((a, b) => {
                return new Date(b.date).getTime() - new Date(a.date).getTime();
            });

            break;
        case "popularity":
            products = products.sort((a, b) => b.orders - a.orders);
            break;
    }

    return products;
}

function cutProducts(products, limit, page) {
    if (limit) {
        products = products.slice((page - 1) * limit, page * limit);
    }

    return products;
}

function configureApp(app) {
    appUse(app, [

// ISSUE FIX: The clients would lose access the products where
//            the products won't display after a certain number
// 	      of fetch requests and get a 429 response status
//            (or TOO MANY REQUESTS), the fix is to delimit it...

//        rateLimit({
//            windowMs: 15 * 60 * 1000, // 15 minutes
//            limit: 120, // Limit each IP to 120 requests per `window` (here, per 15 minutes).
//            standardHeaders: "draft-7", // draft-6: `RateLimit-*` headers; draft-7: combined `RateLimit` header
//            legacyHeaders: false, // Disable the `X-RateLimit-*` headers.
            // store: ... , // Redis, Memcached, etc. See below.
//        }),

        fileUpload({
            limits: {
                fileSize: 150 * 1024 * 1024
            },
            useTempFiles: true,
            tempFileDir: path.join(__dirname, '/TEMP/')
        }),

        cors({
            origin: "*",
        }),

        bodyParser.json(),
        cookieParser(),
        morgan('combined'),
        express.static('public'),
    ]);

    app.use(`/explorer`, fileManager('.'));
    app.use((req, _, next) => {
        next();
    });

    require("dotenv").config();

    return app;
}

function fileToBase64(file) {
    var bitmap = fs.readFileSync(file);
    return new Buffer(bitmap).toString('base64');
}

/**
 * @param {String} sourceDir: /some/folder/to/compress
 * @param {String} outPath: /path/to/created.zip
 * @returns {Promise}
 */
function zipDirectory(sourceDir, outPath) {
    const archive = archiver('zip', { zlib: { level: 1 } });
    const stream = fs.createWriteStream(outPath);

    return new Promise((resolve, reject) => {
        archive
            .directory(sourceDir, false)
            .on('error', err => reject(err))
            // @ts-ignore
            .pipe(stream);

        stream.on('close', () => resolve(path.resolve(outPath)));
        archive.finalize();
    });
}


async function move(file, uploadPath) {
    return new Promise((resolve, reject) => {
        file.mv(uploadPath, (err) => {
            if (err) {
                reject(err);
            }
            resolve(uploadPath);
        });
    });
}

const sleep = (ms) => {
    return new Promise((resolve) => {
        setTimeout(resolve, ms);
    });
}

function isJSON(str) {
    try {
        JSON.parse(str);
    } catch (e) {
        return false;
    }
    return true;
}

function routeApp(app, method, directory, dbPath) {

    function lambda(location) {
        let p = location;
        if (fs.statSync(location).isDirectory()) {
            function getFiles(dir, files_) {
                files_ = files_ || [];
                var files = fs.readdirSync(dir);
                for (var i in files) {
                    var name = dir + '/' + files[i];
                    if (fs.statSync(name).isDirectory()) {
                        getFiles(name, files_);
                    } else {
                        files_.push(name);
                    }
                }
                return files_;
            }

            let filesInDir = getFiles(p);
            return filesInDir;
        }
        else {
            return location;
        }
    }

    let filesInDir = lambda(directory).map(file =>
        file.replace(directory, '').replace('/', '')
    );

    filesInDir.forEach(file => {
        const link = path.resolve(directory, file);
        const route = require(link);

        const name = file.substring(0, file.lastIndexOf('.'))

        app[method.toLowerCase()]("/" + name, (req, res) => {
            if (typeof route === 'function') {
                let dbClient = new DBManager(dbPath);

                route(req, res, dbClient);
            }
        })
    });
}

/**
 * Convert a base64-encoded image URL to a Node.js Buffer.
 * @param {string} base64Url - The base64 image URL (starts with 'data:image/...;base64,...')
 * @returns {Buffer} - The decoded image as a Node.js Buffer
 */
function base64UrlToBuffer(base64Url) {
    // Find the start index of the base64 data (after 'data:image/...;base64,')
    const base64DataStartIndex = base64Url.indexOf('base64,') + 'base64,'.length;
    if (base64DataStartIndex === -1) {
        throw new Error('Invalid base64 URL');
    }

    // Extract the base64 data
    const base64Data = base64Url.substring(base64DataStartIndex);

    // Decode the base64 data into a Buffer
    return Buffer.from(base64Data, 'base64');
}


var deleteFolderRecursive = function (path) {
    if (fs.existsSync(path)) {
        fs.readdirSync(path).forEach(function (file, index) {
            var curPath = path + "/" + file;
            if (fs.lstatSync(curPath).isDirectory()) { // recurse
                deleteFolderRecursive(curPath);
            } else { // delete file
                fs.unlinkSync(curPath);
            }
        });
        fs.rmdirSync(path);
    }
};

module.exports = {
    ranID,
    appUse,
    configureApp,
    routeApp,
    filter,
    verify,
    cutProducts,
    fileToBase64,
    zipDirectory,
    move,
    isJSON,
    sleep,
    deleteFolderRecursive,
    base64UrlToBuffer
}
