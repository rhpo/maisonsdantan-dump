const { ranID } = require("../../lib");

module.exports = (req, res, db) => {
    let { name, email, message, phone } = req.body;

    name = name.trim().substring(0, 50);
    email = email.trim().substring(0, 50);
    message = message.trim().substring(0, 1000);
    phone = phone.trim().substring(0, 50);

    if (!name || !email || !message || !phone) {
        res.status(400).send("Please fill all fields");
    } else {
        db.update((database) => {
            database.messages.push({
                name,
                email,
                message,
                phone,
                id: ranID(database.messages),
                date: new Date(),
            });

            return db;
        });

        res.status(200).send("Message sent successfully");
    }
}
