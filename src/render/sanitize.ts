import DOMPurify from "dompurify";

/**
 * What the sanitize step lets through on top of DOMPurify's defaults.
 *
 * DOMPurify's defaults already keep the usual HTML elements (`details`, `kbd`,
 * `img`, tables, ...), `id`, `class`, `style` and every `data-*` attribute,
 * and drop `<script>`, `on*` handlers and `javascript:` URLs. Later stages
 * extend this policy rather than calling DOMPurify themselves.
 */
export interface SanitizePolicy {
  /** Extra attributes to keep, beyond DOMPurify's default allowlist. */
  attributes: string[];
  /** Extra elements to keep, beyond DOMPurify's default allowlist. */
  tags: string[];
  /** URL schemes allowed in `href` / `src`. Relative URLs and `#anchors` are always allowed. */
  uriSchemes: string[];
}

export const sanitizePolicy: SanitizePolicy = {
  attributes: [],
  tags: [],
  // `localfile`: local images (LOCAL_IMAGE_SCHEME in ./links).
  uriSchemes: ["http", "https", "mailto", "tel", "localfile"],
};

function uriPattern(schemes: string[]): RegExp {
  const escaped = schemes.map((s) => s.replace(/[.+-]/g, "\\$&")).join("|");
  // A known scheme, or anything that does not start with `scheme:` (relative paths, anchors).
  return new RegExp(`^(?:(?:${escaped}):|[^a-z]|[a-z+.\\-]+(?:[^a-z+.\\-:]|$))`, "i");
}

/** Removes scripts and other active content from rendered HTML. */
export function sanitizeHtml(html: string, policy: SanitizePolicy = sanitizePolicy): string {
  return DOMPurify.sanitize(html, {
    ADD_ATTR: policy.attributes,
    ADD_TAGS: policy.tags,
    ALLOWED_URI_REGEXP: uriPattern(policy.uriSchemes),
    // DOM-clobbering protection drops ids such as `title` or `body`, which
    // heading anchors (ticket 05) produce. The page script never reads named
    // properties off `document`, so the protection buys nothing here.
    SANITIZE_DOM: false,
  });
}
