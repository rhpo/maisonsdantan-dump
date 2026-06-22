
const jwt = require("jsonwebtoken");
const DBManager = require("../../../../lib/data");
const express = require('express');
const config = require("../../../../lib/config");
const { verify } = require("../../../../lib");

/**
 * @param {express.Request} req
 * @param {express.Response} res
 * @param {DBManager} db
 */
module.exports = (req, res, db) => {

    db.isValidAdminToken(user => {

        return res.status(200).json({
            status: 200,
            success: true,
            users: {
                authorized: db.database.admin.authorized,
                pending: db.database.admin.pending
            }
        });

    }, req.body['authtoken'], res);

}
