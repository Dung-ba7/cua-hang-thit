# Checkout COD MVP

`POST /checkout` accepts JSON: `fullName`, `phone`, `address`, optional `notes`,
`paymentMethod: "cod"`, page-issued `csrfToken` and `requestToken`, `expectedSubtotal`,
and `items: [{productId: "<real numeric ID>", grams: 350, qty: 1}]`.
Names, prices and totals from localStorage are never persisted as authoritative product data.

## Approved MVP contracts

- Delivery is temporarily free; shipping management and promotions are outside this slice.
- WEIGHT products use kg: `(grams * qty) / 1000`; minimum and step are anchored at
  `min_weight_gram`. UNIT products use `qty`; grams are display metadata only.
- Products supply authoritative unit prices. Each line follows SQL `DECIMAL(18,2)`
  HALF_UP rounding, subtotal is the sum of lines, and COD total is HALF_UP whole VND.
- Stock is checked against unexpired ACTIVE/NEAR_EXPIRY batches less reservations.
  Checkout neither reserves nor deducts stock. NEW orders await staff checks;
  this MVP does not guarantee stock against concurrent orders.
- Guest checkout creates a new Customers row. A phone already in Customers is rejected;
  no existing customer is linked, disclosed or modified from guest input.
- Authenticated sessions may contain a `Users` object in `currentUser`, `user` or
  `loggedInUser`; the service rechecks active CUSTOMER status in the database.
  Login/Register are unchanged. An existing customer is resolved only by trusted user ID.
- Orders use ONLINE / DELIVERY / NEW / COD_PENDING / UNASSIGNED. Actual weight and
  batch allocation remain unset, price is not finalized, and no money is recorded as received.

## Transaction and responses

Customer creation and Orders/OrderItems inserts share one JDBC connection and transaction.
Only a successful commit produces success. A SQL failure rolls back all work.
PRICE_CHANGED returns the authoritative subtotal/total and requires explicit confirmation.
Validation/database errors preserve the cart. A response lost in transport is retried with
the exact original payload and token. A commit acknowledgement failure is terminal
COMMIT_UNCERTAIN; users must verify its reference with the store rather than create another order.

Idempotency is bounded to the last 32 page tokens in one live HTTP session, synchronized
for concurrent requests in that session. It is not durable across server restarts or multiple
application instances. Reusing a processed token with different data is rejected. A completed
page cannot submit another order; reload Checkout to obtain a fresh token.

The UI clears the cart only if it has not changed since submission. Concurrently changed
carts are preserved with an explicit warning. Product catalog dependency: Home/Products must
provide real Product IDs; previous mock IDs are rejected, never silently matched by name.

## Verification

Unit tests cover request shape, bounds, phone normalization, product sale modes and pricing.
Real SQL integration tests opt in with `-Dcheckout.integration=true` and must guard the local
FreshFoodManagement_v4 target and clean up only uniquely tagged test fixtures. No test may
mutate the old database or run the official initialization script.

Run the installed Maven without deleting historical target artifacts:

```powershell
$env:MAVEN_SKIP_RC = '1'
mvn.cmd -o -B -Dcheckout.integration=true package
node --test src/test/js/storefront.test.cjs
```

Observed verification for this implementation: 30 Java tests passed (including six
real SQL integration tests and existing Register/User tests), five JavaScript tests
passed, and WAR packaging succeeded. An isolated Tomcat/browser run verified real COD
creation, same-token replay, concurrent replay, changed-payload rejection, price
confirmation, CSRF and guest-phone rejection, and exact retry after a lost response
even after the current cart/form changed. Four runtime orders were verified and their
owned fixture rows removed; inventory was unchanged. This is local MVP evidence, not
a claim of durable idempotency or prevention of overselling.

Home/Products now load real database products while retaining their existing layout.
Legacy mock cart IDs are preserved locally but rejected by checkout; remove those
items and add real products. Seafood subtype controls are unavailable until the
catalog provides authoritative subtype data. Seed batches use historical dates;
manual success testing needs an eligible, unexpired development batch. Integration
tests create and remove their own future-dated fixtures without changing seed rows.
