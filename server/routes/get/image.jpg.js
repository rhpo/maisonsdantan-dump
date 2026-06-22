
const fs = require('fs');
const path = require('path');
const DBManager = require("../../lib/data");

const sharp = require('sharp');

const express
    = require('express')

/**
 * @param {express.Request} req
 * @param {express.Response} res
 * @param {DBManager} db
 */
module.exports = async (req, res, db) => {

    let { product, variant, shooting } = req.query;

    const isShooting = !!shooting;

    function notFound() {
        return res.status(404).json({
            success: false
        })
    }

    const exists = p => fs.existsSync(p);

    if (!product || !variant) return notFound();

    let products = path.join(__dirname, '../../products');

    let productFolder = path.join(products, product.toString());
    if (!exists(productFolder)) return notFound();

    if (!isShooting) {
        let imagePath = path.join(productFolder, variant + ".client.jpg");
        if (!exists(imagePath)) return notFound();
        else {
	
	    // NEW POLICY: don't send the image to the client anymore,
            // instead, return a 404.

            // res.setHeader('Content-Type', 'image/jpeg');
            // return res.sendFile(imagePath);
        
	    // NEW code:
            
	     return res.status(404).send(JSON.stringify({
                        error:    'access_denied',
                        message:  'Unauthorized Resource!'
                }));

}
    } else {
        let imagePath = path.join(productFolder, "/shootings/" + variant + "/" + shooting + ".jpg");

        if (!exists(imagePath)) return notFound();
        else {


			const IMAGE_WIDTH = 1200;
			const IMAGE_HEIGHT = 720;

			const resizedImageBuffer = await sharp(imagePath)
			      .resize(IMAGE_WIDTH, IMAGE_HEIGHT, {
			       // fit: sharp.fit.cover, // ensures the image covers the entire width and height
			        fit: sharp.fit.contain, // ensures the image covers the entire width and height
			        position: sharp.gravity.center, // center gravity
			        background: { r: 255, g: 255, b: 255, alpha: 1 } // white background

			      }).toBuffer();

	        res.setHeader('Content-Type', 'image/jpeg');
	        return res.send(resizedImageBuffer);
    
	    }

    }
}
