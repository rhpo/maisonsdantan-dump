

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
    const id = req.body['id'];

    if (!id) {
        return res.status(401).json({
            status: 401,
            success: false,
            reason: 'MISSING_PARAMS',
            message: 'Authentication required'
        });
    }

    db.isValidAdminToken((user) => {

        db.removeProduct(id, user);

        return res.status(200).json({
            status: 200,
            success: true,
            reason: 'ACCESS_GRANTED',
        })

    }, token, res);

}
