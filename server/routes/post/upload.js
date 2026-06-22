"use strict";

const ClientApi = require("freeimage.js");

const axios = require("axios");
const path = require("path");
const jwt = require('jsonwebtoken');
const fs = require("fs");
const sizeOf = require("image-size")
const jimp = require('jimp');
const { fileToBase64, zipDirectory, isJSON, move, sleep, ranID, deleteFolderRecursive, base64UrlToBuffer } = require("../../lib");

const DBManager = require("../../lib/data");
const express = require('express');
const { verify } = require("../../lib");

const mergeImages = require('merge-images');
const { Canvas, Image } = require('canvas');
const fileUpload = require("express-fileupload");

const api = new ClientApi({
    key: process.env["FREEIMAGE"],
});

const watermark = (imagePath, watermarkPath, opacity = 0.5) => {
    return new Promise(async (r, rj) => {

        let imageSize = sizeOf.default(imagePath);
        let imageWidth = imageSize.width;
        let imageHeight = imageSize.height;

        let newWatermarkPath = path.join(path.dirname(watermarkPath), "new_" + path.basename(watermarkPath));

        const image = await jimp.read(watermarkPath);

        let scalar = 0.8;

        await image.resize(parseInt((imageWidth || '').toString()) * scalar, jimp.AUTO);
        await image.writeAsync(newWatermarkPath);

        let watermarkSize = sizeOf.default(newWatermarkPath);

        let yCenter = (parseInt((imageHeight || '').toString()) - parseInt((watermarkSize.height || '').toString())) / 2;
        let xCenter = (parseInt((imageWidth || '').toString()) - parseInt((watermarkSize.width || '').toString()) * scalar) / 2;

        mergeImages([
            { src: imagePath, },
            { src: newWatermarkPath, opacity, x: xCenter / 2, y: yCenter }
        ], {
            Canvas: Canvas,
            Image: Image
        })
            .then(b64 => {

                fs.unlinkSync(newWatermarkPath);

                r(base64UrlToBuffer(b64));
            });
    })
}

let imageUploadDelay = 1000;

/**
 * @param {express.Request} req
 * @param {express.Response} res
 * @param {DBManager} db
 */
module.exports = async (req, res, db) => {

    let files = req.files || {};

    let authtoken = req.body.authtoken;
    let product = req.body.product;
    let models = req.body.models;

    if (!isJSON(product) || !isJSON(models)) {
        return res.status(401).json({
            success: false,
            reason: "MISSING_PARAMS",
        });
    }

    product = JSON.parse(product);
    models = JSON.parse(models);

    product.id = ranID(db.database.products);

    // if (!req.files || Object.values(files).length !== models.length) {
    //     return res.status(401).json({
    //         success: false,
    //         reason: "MISSING_FILES",
    //         message: 'Veuillez ajouter une image pour chaque variante'
    //     });
    // }


    db.isValidAdminToken(async (user) => {

        let names = Object.keys(files);

        let patterns = names.filter(name => !name.includes('-'));
        let shootings = names.filter(name => name.includes('-'));

        //         {
        //             id: 3,
        //                 name: 'fdqfqdfdqcwwXXfeq',
        //                     image: {
        //                 name: 'jakob-owens-EwRM05V0VSI-unsplash.jpg',
        //                     data: <Buffer >,
        //                         size: 4055131,
        //                         encoding: '7bit',
        //                         tempFilePath: '/home/ramy/code/maisonsdantan/server/lib/TEMP/tmp-4-1726613238327',
        //                         truncated: false,
        //                         mimetype: 'image/jpeg',
        //                         md5: 'df4a95932654fb97dfe1de864497a00c',
        //                         mv: [Function: mv]
        //   },
        //                         shootings: [ {id: '1', image: [Object] } ]
        // }


		// since we don't have 'patterns' anymore because we're not uploading, we would create the 'parretrns' ourselfs

		patterns = shootings.map(s => s.split('-')[0]);
		patterns = patterns.filter(function(item, pos) {
		    return patterns.indexOf(item) == pos;
		})
        
        let variants = [];

        for (let index = 0; index < patterns.length; index++) {

            let modelID = patterns[index];

            let v = {
                id: parseInt(modelID),
                name: models[index].name,
                // /** @type {Array<{ id: string, image: fileUpload.UploadedFile[] | fileUpload.UploadedFile }>} */
                // @ts-ignore

                // REMOVED IMAGE
                // image: files[modelID],

				image: null, // it was `image: files[modelID]` (aka. the photo at the first square of the variant).
				             // but the owner decided to remove this feature (image) and only work with the shootings...
                
                /** @type {Array<{ id: string, image: fileUpload.UploadedFile[] | fileUpload.UploadedFile | string }>} */
                shootings: []
            };


            shootings.filter(shooting => {
                if (files[shooting]) {
                    let shootingModelID = shooting.split("-")[0];
                    let shootingID = shooting.split("-")[1];

                    if (shootingModelID === modelID) {
                        let image = files[shooting];
                        v.shootings.push({ id: shootingID, image });
                    }
                }
            })

            variants.push(v);

        }

        let productDirectory = path.join(__dirname, "../../products/" + product.id);

        if (!fs.existsSync(productDirectory))
            fs.mkdirSync(productDirectory, { recursive: true });

        if (variants.length > 0) {
            for (let i = 0; i < variants.length; i++) {

                let variant = variants[i];
                let id = variant.id;
                let name = id.toString() + ".jpg";

                const uploadPath = path.join(productDirectory, name);
                let firstFile = variant.image;

                if (firstFile != null) {
	                try {
	                    await move(firstFile, uploadPath);
	                } catch (error) {
	                    return res.status(500).json({
	                        success: false,
	                        reason: "FAILED_TO_MOVE_FILE",
	                        error: "Erreur Serveur: " + error.message
	                    });
	                }
                } else {
                	// upload an empty image (white square frame).

					fs.copyFile('./empty.png', uploadPath, (err) => {
					                	    if (err) {
					                	        console.error('Error copying the file:', err);
					                	    } else {
					                	        console.log('File copied successfully to', uploadPath);
					                	    }
					                	});                	
                }


                // create: /shootings directory

                let shootingsDirectory = path.join(productDirectory, "/shootings/" + variant.id);

                if (!fs.existsSync(shootingsDirectory))
                    fs.mkdirSync(shootingsDirectory, { recursive: true })

                variant.shootings.forEach(async sh => {

                    let shootingName = path.join(shootingsDirectory, sh.id + ".jpg");

                    try {
                        await move(sh.image, shootingName);
                    } catch (error) {
                        return res.status(500).json({
                            success: false,
                            reason: "FAILED_TO_MOVE_FILE",
                            error: "Erreur Serveur: " + error.message
                        });
                    }

                    sh.image = process.env['ENDPOINT'] + "/image.jpg?product=" + product.id + "&variant=" + variant.id + "&shooting=" + sh.id
                })

				if (variant.image != null) {
					// ####### WATERMARK #############
					let watermarkedImage = path.join(productDirectory, name.split(".")[0] + ".client.jpg");
					let watermarkLogo = path.join(__dirname, "../../watermark.png");

					try {
					    let buffer = await watermark(uploadPath, watermarkLogo, 0.5);
					    fs.writeFileSync(watermarkedImage, buffer);
					} catch (error) {
					    return res.status(500).json({
					        success: false,
					        reason: "FAILED_TO_READ_IMAGE",
					        error: "Erreur Serveur: Impossible de lire l'image" + error.message
					    });
					}

					// @ts-ignore
					variant.image = process.env['ENDPOINT'] + "/image.jpg?product=" + product.id + "&variant=" + variant.id
					// ######## END WATERMARK #####
				}

				else {
						variant.image = process.env['ENDPOINT'] + "/null.jpg"
				}
            }
        }

        let productData = {
            id: product.id,
            date: new Date().toString(),
            name: product.name,
            description: product.description,
            category: product.category,
            shape: product.shape,
            models: variants, // "image" keys are not typeof `string`, they're files, we need to change them ASAP.
            orders: 0
        };

        // @ts-ignore
        db.addProduct(productData, user);

        return res.status(200).json({
            success: true,
            reason: "PRODUCT_CREATED",
            message: "Le produit a été créé avec succès",
            product: productData
        });

    }, authtoken, res);
}
