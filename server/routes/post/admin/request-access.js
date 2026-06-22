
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

    const user = req.body['google-account'];

    const status = db.isAdmin(user);

    // if he's already an admin or he has already requested to be an admin, return an error
    if (["pending", "authorized"].includes(status)) {
        return res.status(401).json({
            status: 401,
            success: false,
            reason: 'ALREADY_PENDING',
            message: "You are already in the Pending list"
        })
    }

    // else, add him to the pending list
    db.addPendingAdmin(user) ?
        res.status(200).json({
            status: 200,
            success: true,
            reason: 'REGISTERED',
            message: "Your request for Administration is being reviewed."
        }) :
        res.status(401).json({
            status: 401,
            success: false,
            reason: 'UNAUTHORIZED'
        });

}
