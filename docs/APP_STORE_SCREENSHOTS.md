# App Store Screenshots

The store screenshots are generated, not captured by hand.

## The plan lives in Storybook

`src/screens/openbot/StoreScreenshots.stories.tsx` holds one story per store
image, in listing order: a caption over the screen it describes, on mock data.
Open **Store → Screenshots** in Storybook (`npm run storybook`) to review them.
To change an image, its caption, or the order, edit that file.

Everything shown has to be something the shipped app does. Keep the tab bar and
data in step with the app.

## Render

```bash
npm run screenshots
```

Renders every story at both required sizes into `fastlane/screenshots/en-US/`:

| Slot | Pixels | File prefix |
|------|--------|-------------|
| iPhone 6.9" | 1320 x 2868 | `iphone-6.9_` |
| iPad 13" | 2064 x 2752 | `ipad-13_` |

It uses a Storybook already running on port 6006, or starts one. Commit the
images along with the story change.

The stories render through react-native-web in Chromium, which is close to the
app on a Mac (same system font) but not the app itself. Check a shot against
the simulator after a large layout change.

## Upload

Needs fastlane (`bundle install`) and an App Store Connect API key
(Users and Access → Integrations) in the environment:

```bash
export ASC_KEY_ID=...
export ASC_ISSUER_ID=...
export ASC_KEY_PATH=/path/to/AuthKey_XXXX.p8

bundle exec fastlane ios upload_screenshots   # replaces the listing's images
bundle exec fastlane ios upload_metadata      # listing text from fastlane/metadata
```

Both write to the editable App Store version matching `expo.version` in
`app.json`, creating it if needed. Neither submits for review.
