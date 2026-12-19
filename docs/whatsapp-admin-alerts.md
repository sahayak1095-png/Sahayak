# Saha-yak WhatsApp admin alerts

The application sends approved WhatsApp template messages through Meta WhatsApp Cloud API. It never sends from the admin's own number: the connected WhatsApp Business sender is separate, and the recipient defaults to the existing admin mobile **+91 8884721366**.

## Render backend environment variables

Set these on the Saha-yak backend service after creating/configuring the Meta WhatsApp Business Platform sender:

- `WHATSAPP_ACCESS_TOKEN`: Meta permanent/system-user access token.
- `WHATSAPP_PHONE_NUMBER_ID`: the sender phone-number ID from the Meta app.
- `WHATSAPP_TEMPLATE_NAME`: approved template name; defaults to `sahayak_admin_alert`.
- `WHATSAPP_TEMPLATE_LANGUAGE`: approved template language; defaults to `en`.
- `ADMIN_WHATSAPP_NUMBER`: optional override in international digits-only format; defaults to `918884721366`.

Do not put the access token in Vite variables or commit it to Git.

## Required approved Meta template

Create and get approval for a utility template named `sahayak_admin_alert` (or set the matching template name above) with three body placeholders:

`Saha-yak alert: {{1}}. {{2}}. Reference: {{3}}`

The application supplies:
1. Alert title.
2. Short event summary.
3. Booking/enquiry reference.

Meta may require template review and WhatsApp Business account verification before messages can be delivered. Until credentials and an approved template are configured, in-app admin notifications continue working and WhatsApp delivery is safely skipped.

## Important customer events

New customer profile registration, service booking/cancellation, property enquiry/visit request, buyer enquiry, event enquiry, resort enquiry, resort booking, resort advance payment submission, and resort booking cancellation create in-app admin notifications. The same event alerts are sent to the configured WhatsApp recipient when Cloud API is enabled. Admin-initiated payment verification outcomes also generate WhatsApp alerts.
