# Property visit booking and UPI payment

## Buyer flow
- Buyer chooses a preferred date and time; these are explicitly described as estimates, not a confirmed appointment.
- The request initially appears to the admin as `Requested`.
- Admin edits the request, adds the Google Maps meetup URL and instructions, and changes the visit status to `AwaitingPayment`.
- The buyer dashboard then displays the property category, title, locality, price, area, up to two photos, requested schedule, meetup link, instructions and ₹149 UPI QR.
- No payment screenshot or transaction ID is collected.
- Admin checks the bank/UPI credit independently, sets payment status to `Paid`, enters the final confirmed date/time and keeps the meetup link, then sets visit status to `Confirmed`.
- The API rejects confirmation unless payment is marked Paid and final date, time and meetup link are supplied.

## UPI QR configuration
Set the Vite environment variable `VITE_PROPERTY_VISIT_UPI_ID` in the Vercel project and redeploy the frontend. Example format: `merchantname@bank` (replace with the actual Saha-yak UPI ID). Do not put bank passwords, API secrets or other credentials in this variable.

The frontend builds a ₹149 UPI payment URI for each visit and displays it as a QR image. The QR image is rendered by QRServer; it contains only the configured UPI ID, merchant display name, amount and visit reference. If the variable is not configured, buyers see a message that the QR is not yet configured.

## Admin workflow
In Admin Dashboard → Property approvals → Visit requests → Edit visit:
- edit buyer contact details and requested date/time
- set final confirmed date/time
- add/edit Google Maps meetup link and instructions
- set payment status to Awaiting payment, Paid (verified offline), or Rejected
- set visit status and add an admin remark visible to the buyer

All edits are recorded in the existing admin activity log. The backend endpoint requires the trusted Firebase admin claim.
