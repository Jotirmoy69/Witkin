"""Writes the source file that SideStore and AltStore read to offer updates.

    python3 scripts/altstore-source.py <ipa> <download url> <output json>

Everything that must match the app is read from the IPA: these stores refuse to
install an app whose permissions or version differ from what the source says.
Only the newest version is listed, as the permissions apply to every version.
"""

import json
import os
import plistlib
import re
import sys
import zipfile
from datetime import datetime, timezone

REPO = "https://github.com/Jotirmoy69/Witkin"
ICON = "https://raw.githubusercontent.com/Jotirmoy69/Witkin/main/assets/images/icon.png"

ipa, url, output = sys.argv[1:]

with zipfile.ZipFile(ipa) as archive:
    names = archive.namelist()
    info_path = next(n for n in names if re.fullmatch(r"Payload/[^/]+\.app/Info\.plist", n))
    info = plistlib.loads(archive.read(info_path))
    # The app asks for no entitlements. An extension or a signature would bring some.
    if any(".appex/" in n or "/_CodeSignature/" in n and n.count("/") == 3 for n in names):
        sys.exit("The IPA has an extension or a signature: list its entitlements in this script.")

app = {
    "name": "Witkins",
    "bundleIdentifier": info["CFBundleIdentifier"],
    "developerName": "Jotirmoy",
    "subtitle": "A personal music player",
    "localizedDescription": "A music player with a vinyl record at its heart.\n\n"
    "A hobby project without regular maintenance. It may stop working at any time.",
    "iconURL": ICON,
    "tintColor": "#141413",
    "category": "entertainment",
    "versions": [
        {
            "version": info["CFBundleShortVersionString"],
            "buildVersion": info["CFBundleVersion"],
            "date": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "downloadURL": url,
            "size": os.path.getsize(ipa),
            "minOSVersion": info["MinimumOSVersion"],
        }
    ],
    "appPermissions": {
        "entitlements": [],
        "privacy": {key: text for key, text in info.items() if key.endswith("UsageDescription")},
    },
}

with open(output, "w", encoding="utf-8") as file:
    json.dump({"name": "Witkins", "website": REPO, "iconURL": ICON, "apps": [app]}, file, indent=2)
    file.write("\n")
