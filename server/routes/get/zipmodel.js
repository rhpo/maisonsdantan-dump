



const DBManager = require("../../lib/data");
const express = require('express');
const { verify } = require("../../lib");
const path = require("path");
const fs = require("fs");

/**
 * @param {express.Request} req
 * @param {express.Response} res
 * @param {DBManager} db
 */
module.exports = (req, res, db) => {

    const token = (req.query.authtoken || '').toString();
    const modelID = req.query.id;

    if (!modelID) return res.status(400).json({
        status: 400,
        success: false,
        reason: 'MISSING_PARAMETERS',
        message: 'Missing parameters'
    });

    db.isValidAdminToken((user) => {

        let zip = "../../uploads/" + modelID + ".zip";

        zip = path.resolve(__dirname, zip);

        if (!fs.existsSync(zip)) {
            return res.status(400).json({
                status: 400,
                success: false,
                reason: 'MISSING_FILE',
                message: 'The file does not exist'
            });
        }

        return res.status(200).download(zip, `${modelID}.zip`, (err) => {
            fs.unlinkSync(zip);

            if (err) {
                return res.status(500).json({
                    status: 500,
                    success: false,
                    reason: 'DOWNLOAD_FAILED',
                    message: 'Failed to download the file'
                });
            }

        });
    }, token, res);
}
