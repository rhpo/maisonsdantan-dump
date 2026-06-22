#!/usr/bin/env node

const path = require("path");
let { configureApp, routeApp } = require("./lib/index");

var dbPath = path.resolve(__dirname, "database.json");
var fetch = require('node-fetch');

var DBManager = require("./lib/data");
var db = new DBManager(dbPath);

require("dotenv").config();

const port = +(process.env['PORT'] || 3000);
const app = configureApp(require("express")());

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*'); // Replace with your frontend's origin
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization'); // Adjust allowed headers if needed
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS'); // Adjust allowed methods if needed
  next();
});

let accountKey = '2vrxe04p8d9fsob'
let ownerAccountKey = 'eth52p8d1b627t2'

async function sendNotification(title, message, key = accountKey, group = 'Server') {
    const url = 'https://alertzy.app/send';
    const payload = {
        accountKey: key,
        title,
        message,
        group,
    };

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams(payload),
        });

        const result = await response.json();
        console.log(result);
    } catch (error) {
        console.error('Error sending notification:', error);
    }
}

app.get('/notify', (req, res) => {
	let { title, message, group } = req.query;

	title = decodeURI(title || 'Hello World')
	message = decodeURI(message || 'This is a notification!')
	group = decodeURI(group || 'Server')

	sendNotification(title, message, accountKey, group);

	res.send("Done!");
})

app.get('/owner-notify', (req, res) => {
	let { title, message, group } = req.query;

	title = decodeURI(title || 'Hello World')
	message = decodeURI(message || 'This is a notification!')
	group = decodeURI(group || 'MAISONS D\'ANTAN')

	sendNotification(title, message, ownerAccountKey, group);

	res.send("Done!");
})

routeApp(app, "GET", "./routes/get", dbPath);
routeApp(app, "POST", "./routes/post", dbPath);

console.log(process.env['ENDPOINT']);

app.listen(port, () => {
  console.log("Server is running on http://localhost:" + port);
});
