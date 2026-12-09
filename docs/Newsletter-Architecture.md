# Newsletter Architecture

The Regenfass newsletter uses a self-hosted Listmonk instance to manage subscribers and Brevo as the SMTP service for delivering email. This keeps the subscription and list-management workflow under our control while using Brevo as the outbound mail relay.

## System overview

```mermaid
flowchart LR
  subgraph Apps [Regenfass web apps]
    Website[Homepage / documentation site]
    Installer[Installer]
    Form[Newsletter subscription form]
  end

  Function[Netlify Function newsletter-subscribe]

  subgraph Listmonk [Self-hosted Listmonk]
    API[Authenticated API]
    ListDe[German news list]
    ListEn[English news list]
    Optin[Opt-in mail]
    Campaign[Campaign management]
  end

  Brevo[Brevo SMTP service]
  Recipients[Newsletter recipients]

  Website --> Form
  Installer --> Form
  Form -->|HTTPS POST: email, language, list| Function
  Function -->|Upsert subscriber with attribs.language| API
  API -->|language = de| ListDe
  API -->|language = en| ListEn
  API --> Optin
  ListDe --> Campaign
  ListEn --> Campaign
  Optin -->|SMTP| Brevo
  Campaign -->|SMTP| Brevo
  Brevo -->|Email delivery| Recipients
```

Listmonk is the central system for newsletter subscriptions, list membership, and campaign management. Brevo is used only as the SMTP service that sends the messages prepared by Listmonk.

## Components

### Newsletter form

The shared Regenfass brand package provides the newsletter form used by the web applications. The form does not talk to Listmonk directly. It posts the subscriber's email address, the active `de` or `en` locale and the matching list key (`news-de` or `news-en`) to the homepage Netlify Function `newsletter-subscribe`.

### Netlify Function `newsletter-subscribe`

The function lives in the homepage app and is the only part that talks to Listmonk. It:

- accepts requests only from the Regenfass web apps;
- validates the email address and the language (`de` or `en`);
- picks the German or English news list from its configuration;
- looks up the subscriber through the authenticated Listmonk API and creates or updates them; and
- stores the language as the subscriber attribute `attribs.language`.

The function reads its settings from environment variables. Real values stay in the Netlify environment and are never committed:

| Variable                   | Purpose                                  |
| -------------------------- | ---------------------------------------- |
| `LISTMONK_URL`             | Base URL of the Listmonk instance        |
| `LISTMONK_API_USER`        | Listmonk API user                        |
| `LISTMONK_API_TOKEN`       | Token of that API user                   |
| `LISTMONK_NEWS_DE_LIST_ID` | ID of the German news list in Listmonk   |
| `LISTMONK_NEWS_EN_LIST_ID` | ID of the English news list in Listmonk  |

### Self-hosted Listmonk

Listmonk is responsible for:

- storing and managing newsletter subscribers;
- assigning subscribers to the German or English news list;
- handling subscriptions and unsubscribes;
- preparing and managing newsletter campaigns; and
- handing outgoing messages to the configured SMTP service.

Subscriber language is stored in the JSON attribute `attribs.language`. Campaign and system templates use this value to render German or English content. Missing or unknown values intentionally fall back to German for existing subscribers.

The opt-in mail templates are kept in the repository under `web/templates/listmonk/email-templates/`. They branch on `attribs.language` and fall back to German. After changing them, copy them to the live Listmonk instance as described in `web/templates/listmonk/README.md`.

The Listmonk installation is self-hosted. Its administration interface is the place to maintain lists, review subscribers, and manage newsletter campaigns.

### Brevo SMTP

Brevo is configured as Listmonk's SMTP relay. It provides the outbound email transport and delivers the newsletter to recipients. Brevo is not the source of truth for newsletter lists in this setup, and it is not used as the public subscription form.

Brevo administration and automation settings are available at:

<https://app.brevo.com/automation/automations>

## Typical workflows

### A new subscription

1. A visitor opens the newsletter form on the homepage, documentation site, or installer.
2. The form sends the email address, the active locale and the list key to the `newsletter-subscribe` function over HTTPS.
3. The function validates the request and looks up the email address through the authenticated Listmonk API.
4. For a new subscriber, the function creates them on the list for their language with `attribs.language` set and without pre-confirming the subscription. Listmonk then sends the opt-in mail.
5. For an existing subscriber, the function updates `attribs.language` to the language of this signup and keeps their other attributes. If they are not yet on the list for that language, the function adds them as unconfirmed and asks Listmonk to send the opt-in mail. If they are already on that list, nothing else happens.
6. The subscriber clicks the link in the opt-in mail, and Listmonk confirms the subscription.

### Maintaining the list

List maintenance takes place in Listmonk. Use it to review subscribers, manage list membership, and process unsubscribes. The application UI should only contain the public signup form; subscriber data should not be maintained separately in the web applications.

### Sending a newsletter

1. Create and configure the campaign in Listmonk.
2. Select the appropriate subscriber list and review the recipients.
3. Start the campaign in Listmonk.
4. Listmonk hands the outgoing messages to Brevo over SMTP.
5. Brevo delivers the messages to the recipients.

### Unsubscribing

Unsubscribes are handled by Listmonk. The unsubscribe link in a newsletter leads to the Listmonk subscription-management flow, where the recipient can leave the list. Listmonk remains the authoritative place for the resulting subscription state.

## Privacy boundaries

The subscriber list and its management remain in the self-hosted Listmonk installation. For email delivery, Listmonk necessarily passes the information required to deliver each message to Brevo through SMTP. This means Brevo is part of the email-delivery path, but it does not replace Listmonk as the newsletter list-management system.

When changing this setup, review both the Listmonk configuration and the Brevo SMTP configuration. Keep credentials and other sensitive configuration values outside the repository, for example in environment-specific secrets.

## Useful links

- [Listmonk public subscription page](https://news.regenfass.eu/subscription/form) (not used by the Regenfass web apps)
- [Brevo automation dashboard](https://app.brevo.com/automation/automations)
- [Listmonk documentation](https://listmonk.app/docs/)
