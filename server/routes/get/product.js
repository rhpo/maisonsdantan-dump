module.exports = (req, res, db) => {
    let id = req.query.id;
    let product = db.getProduct(id);

    if (!product || !id) {
        res.status(404).send("Product not found");
    } else {
        res.json(product);
    }
}
