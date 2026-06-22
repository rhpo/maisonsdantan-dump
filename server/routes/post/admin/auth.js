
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

    const {
        user
    } = req.body;

    if (!user) {
        return res.status(401).json({
            status: 401,
            success: false,
            reason: 'INVALID_PARAMS'
        })
    }

    db.log(user, "A se pré-connecte à l'interface d'administration");

    let status = db.isAdmin(user);

    switch (status) {
        case "authorized":
            const authcode = db.generateAdminToken(user);

            res.cookie('authtoken', authcode);

            return res.json({
                status: 200,
                success: true,
                authtoken: authcode,
                message: 'Login successfull, make sure to login again after 1 day.'
            });

        case "pending":
            return res.status(401).json({
                status: 401,
                success: false,
                reason: 'ALREADY_PENDING'
            });

        default:
            return res.status(401).json({
                status: 401,
                success: false,
                reason: 'UNAUTHORIZED_USER',
            });
    }
}
