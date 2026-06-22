
const jwt = require("jsonwebtoken");
const DBManager = require("../../../lib/data");
const express = require('express');
const config = require("../../../lib/config");

/**
 * @param {express.Request} req
 * @param {express.Response} res
 * @param {DBManager} db
 */
module.exports = (req, res, db) => {

    const authcode = req.body['authtoken'];

    var userString = req.body['google-account'];

    if (!userString) {
        return res.status(401).json({
            status: 401,
            success: false,
            reason: 'MISSING_PARAMS',
            message: 'Authentication required'
        });
    }

    /**
     * @type {import("../../../lib/data").User}
     */
    const user = JSON.parse(userString);

    db.isValidAdminToken((admin) => {

        db.removeAdmin(user, admin) ?
            res.status(200).json({
                status: 200,
                success: true,
                reason: 'REMOVED',
                message: `${user.displayName} is no longer an admin`
            }) :
            res.status(401).json({
                status: 401,
                success: false,
                reason: 'UNAUTHORIZED'
            });

    }, authcode, res);


}
