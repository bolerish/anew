/**
 * Firefox built-in data consent for the weather feature.
 *
 * Firefox 140 and later lists the data types the user agreed to share under `data_collection` in
 * `permissions.getAll()`. Browsers without built-in data consent, such as Chrome, have no such key, and the
 * weather works there as it always has.
 * See https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/
 */
import { browser, type Browser } from "#imports";

/** `permissions.Permissions` with the Firefox `data_collection` key, which Chrome's types do not know. */
type DataCollectionPermissions = Browser.permissions.Permissions & { data_collection?: readonly string[] };

const LOCATION: DataCollectionPermissions = { data_collection: ["locationInfo"] };

/**
 * Decide whether granted permissions allow the weather to send a city name or coordinates.
 *
 * @param granted The permissions from `permissions.getAll()`.
 * @returns `true` when the browser has no built-in data consent or the user allowed sharing the location.
 * @example
 * allowsLocation({ permissions: [] }); // true, as in Chrome
 * allowsLocation({ data_collection: [] }); // false
 * allowsLocation({ data_collection: ["locationInfo"] }); // true
 */
export function allowsLocation(granted: DataCollectionPermissions): boolean {
  return granted.data_collection?.includes("locationInfo") ?? true;
}

/**
 * Check whether the browser asks the user before an extension sends data.
 *
 * @returns `true` in Firefox 140 and later, `false` in Chrome.
 */
export async function isConsentRequired(): Promise<boolean> {
  const granted: DataCollectionPermissions = await browser.permissions.getAll();
  return granted.data_collection !== undefined;
}

/**
 * Check whether the weather may send a city name or coordinates now.
 *
 * @returns `true` when consent is not required or the user granted it.
 */
export async function hasLocationConsent(): Promise<boolean> {
  return allowsLocation(await browser.permissions.getAll());
}

/**
 * Ask the user to allow sending the location. Call it directly from a click handler, before any `await`, or
 * Firefox rejects the request for lack of a user action.
 *
 * @returns `true` when the user allowed it or had already allowed it.
 */
export function requestLocationConsent(): Promise<boolean> {
  return browser.permissions.request(LOCATION);
}

/** Thrown instead of sending a weather request while the location consent is missing. */
export class LocationConsentError extends Error {
  override name = "LocationConsentError";
  constructor() {
    super("Firefox location consent is required before sending a city or coordinates.");
  }
}
