/** Goes to one of the main pages by closing what is open over it. `navigate` alone would build all of them again on top. */

import { router, type Href } from 'expo-router';

export function goToTab(href: Href) {
  if (router.canDismiss()) router.dismissAll();
  router.navigate(href);
}
