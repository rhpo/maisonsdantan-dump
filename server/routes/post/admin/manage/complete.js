

const DBManager = require("../../../../lib/data");
const express = require('express');
const { verify } = require("../../../../lib");

/**
 * @param {express.Request} req
 * @param {express.Response} res
 * @param {DBManager} db
 */
module.exports = (req, res, db) => {

    const token = req.body['authtoken'];
    const orderID = req.body['order-id'];

    if (!orderID) return res.status(400).json({
        status: 400,
        success: false,
        reason: 'MISSING_PARAMETERS',
        message: 'Missing parameters'
    });

    db.isValidAdminToken((admin) => {

        db.deleteOrder(orderID, admin);

        res.status(200).json({
            status: 200,
            success: true,
            reason: 'ACCESS_GRANTED',
            message: `Marked order ${orderID} as complete`,
            user: admin
        })

    }, token, res);

}
