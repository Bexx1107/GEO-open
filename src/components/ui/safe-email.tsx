import React from 'react';

interface SafeEmailProps {
  email: string;
  className?: string;
  label?: string;
}

/**
 * SafeEmail renders email addresses with explicit protection against
 * Cloudflare Email Address Obfuscation (Scrape Shield) and proxy mangling.
 *
 * Cloudflare's edge proxy rewrites unescaped mailto links into
 * `/cdn-cgi/l/email-protection#...` which breaks mail client triggers
 * and renders an ugly error page in privacy browsers (Brave) or with strict CSP.
 *
 * Wrapping with <!--email_off--> instructs Cloudflare's proxy parser to ignore the address.
 * An inline onclick handler also ensures clicking/tapping directly opens the native mail client.
 */
export function SafeEmail({ email, className, label }: SafeEmailProps) {
  const displayText = label || email;

  return (
    <span
      dangerouslySetInnerHTML={{
        __html: `<!--email_off--><a href="mailto:${email}" onclick="window.location.href='mailto:${email}'; return true;" class="${className || ''}">${displayText}</a><!--/email_off-->`,
      }}
    />
  );
}
