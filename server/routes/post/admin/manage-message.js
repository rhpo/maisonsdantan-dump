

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
    const messageID = req.body['message-id'];

    if (!messageID) return res.status(400).json({
        status: 400,
        success: false,
        reason: 'MISSING_PARAMETERS',
        message: 'Missing parameters'
    });

    db.isValidAdminToken((user) => {

        db.deleteMessage(messageID, user);

        res.status(200).json({
            status: 200,
            success: true,
            reason: 'ACCESS_GRANTED',
            message: `Marked message ${messageID} as complete`,
            user
        })

    }, token, res);

}
