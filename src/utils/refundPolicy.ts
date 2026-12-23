/**
 * Customers who cancel at least this long before the start time are refunded in full automatically.
 * Later than that, the cancellation becomes a refund request the business approves or declines.
 * Keep in step with the server's `FREE_CANCEL_HOURS`.
 */
export const FREE_CANCEL_HOURS = 3;
