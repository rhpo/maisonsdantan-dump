const { cutProducts, filter } = require("../../lib");
const DBManager = require("../../lib/data");

const express
    = require('express')

/**
 * @param {express.Request} req
 * @param {express.Response} res
 * @param {DBManager} db
 */
module.exports = (req, res, db) => {
    let n = parseInt((req.query.n || "").toString()) || 1;
    let products = db.database.products;

    let sort = req.query._sort;
    let shape = req.query._shape;
    let category = req.query._category;
    let search = req.query._q?.toString() || "";
    let limit = parseInt(req.query._limit?.toString() || "") || null;
    let page = req.query._page || 1;

    products = filter(n, sort, shape, category, search, db);

    let total = Math.ceil(products.length / limit);
	if (limit === null) limit = Infinity;
    products = cutProducts(products, limit, page);

    res.json({
        products,
        total,
    });
}
