module.exports = (req, res, db) => {
    (req, res) => {
        let { orderID } = req.body;

        if (!orderID) {
            res.status(400).send("Please provide order ID");
        }

        let order = db.getOrder(orderID);

        if (!order) {
            res.status(404).send("Order not found");
        } else {
            res.json({
                pending: typeof order.pending !== "undefined" ? order.pending : true,
                details: order.cart.map((product) => {
                    let prod = db.getProduct(product.productID);
                    let variantName = prod.models.find(
                        (m) => m.id === product.variantID,
                    ).name;

                    return `${prod.name} (${variantName}, ${product.width}x${product.height}) en ${product.material}`;
                }),
            });
        }
    }
};
