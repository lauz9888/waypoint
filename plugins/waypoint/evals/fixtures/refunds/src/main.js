'use strict';

const { createServer } = require('./server');
const { createStore } = require('./store');
const { createPaymentsClient } = require('./payments');

const store = createStore({ classes: require('../classes.json') });
const payments = createPaymentsClient({
  baseUrl: process.env.PAYMENTS_URL,
  apiKey: process.env.PAYMENTS_API_KEY,
});

createServer({ store, payments }).listen(Number(process.env.PORT) || 3000);
