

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

        res.status(200).json({
            status: 200,
            success: true,
            reason: 'ACCESS_GRANTED',
            message: `Logged in as admin`,
            user
        })

    }, token, res);

}
