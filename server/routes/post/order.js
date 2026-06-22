const { ranID } = require("../../lib");

module.exports = (req, res, db) => {
    let { cart, info } = req.body;

    if (
        !cart ||
        cart.length === 0 ||
        !info ||
        !info.name ||
        !info.email ||
        !info.phone ||
        !info.address
    ) {
        res.status(400).send("Please fill all fields");
    }

    let orderNumber = ranID(db.database.orders);

    db.update((database) => {
        database.orders.push({
            cart: cart.map((product) => ({
                width: product.width,
                height: product.height,
                material: product.material,
                productID: parseInt(product.id),
                variantID: product.model,
                crop: product.crop,
            })),
            info,
            id: orderNumber,
            date: new Date(),
            pending: true,
        });

        return db;
    });

    res.status(200).json({
        success: true,
        orderID: orderNumber,
        details: cart.map((product) => {
            let prod = db.getProduct(product.id);
            let variantName = prod.models.find((m) => m.id === product.model).name;

            return `${prod.name} (${variantName}, ${product.width}x${product.height}) en ${product.material}`;
        }),
    });
};
