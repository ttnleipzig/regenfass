# Listmonk static templates

The files in `email-templates/` are overrides for Listmonk system emails. They
are kept in the repository because Listmonk's system templates are loaded from
the deployment's `--static-dir`, not managed in the admin template screen.

`base.html` defines Listmonk's `header` and `footer` blocks. It removes the
default card and powered-by footer, then provides the responsive Regenfass
header, linked `ALPHA` badge, bilingual footer, legal links, unsubscribe link,
and transparent waterline asset. `subscriber-optin.html` supplies the complete
double-opt-in message; `subscriber-optin-campaign.html` supplies the content
inserted into an opt-in campaign.

To deploy them, copy the complete Listmonk `static/` directory for the pinned
Listmonk version and overlay these files at
`static/email-templates/`. Start Listmonk with that directory as `--static-dir`.

The deployment must use the same Listmonk version as the copied upstream
`static/` directory. Keep the upstream `base.html` and all other system files
in place, then replace only the files in this directory. Restart Listmonk after
changing the static directory; the admin template editor does not update these
files.

The opt-in templates use `Subscriber.Attribs.language` and fall back to German.
Keep the live files and these repository copies synchronized whenever either
side changes.
