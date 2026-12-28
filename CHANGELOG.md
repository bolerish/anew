# Changelog

## Version v1.3.9

Released on 2026-12-28.

### What got better

<!-- prettier-ignore -->
- New tabs open much faster when you have many bookmarks.
- Renaming a bookmark and moving with the arrow keys no longer lag in a long
    list.
- Search keeps up while you type, even with thousands of bookmarks.
- RSS no longer freezes the page while it looks for new posts. If you follow
    many feeds, new posts are now added about once a second instead of feed by
    feed.
- RSS opens faster and uses less memory when there are many posts. You can still
    search the page, jump to the end, and move through every post with the arrow
    keys.
- With several new tabs open, RSS asks each site for new posts once instead of
    once per tab. The posts still appear in every tab.
- A site that does not answer no longer holds up the posts of the others. They
    used to wait up to 15 seconds for it.

## Version v1.3.8

Released on 2026-12-24.

### What got better

<!-- prettier-ignore -->
- A boxed outline no longer flashes around a field when you press Esc to close
    the add bookmark form or leave the search field. Underlined fields now show
    focus on their bottom line only.
- The arrow keys now work in RSS. Up and down move through posts, and left and
    right go between the folder list and the posts.

## Version v1.3.7

Released on 2026-12-23.

### A calmer grid

<!-- prettier-ignore -->
- In the grid, each name is centered under its icon. It takes up to two lines,
    then is cut with "…". The handle for dragging and the menu stand in the
    corners of the tile, outside the icon and the name.
- Adding or editing a bookmark in the grid opens a small form under its tile, so
    the tiles around it stay where they are.
- The add tile is just a plus. Point at it to see its name.

### What got better

<!-- prettier-ignore -->
- The key hints at the bottom now start under the engine icon of the search
    field.
- In the search engine menu, logos no longer run under their names, and the Bing
    logo is as large as the others.
- In the folder menu, icons no longer run under their labels.
- When you hide the names in the grid, the icons stay where they were.

## Version v1.3.6

Released on 2026-12-23.

### Back up your settings

<!-- prettier-ignore -->
- Under "Back up settings" in the settings, save your settings to a file and
    load it in another browser or on another device. It holds language, theme,
    corners, date and time, shortcuts, weather, and RSS options, plus each
    folder's view and layout and the folders you chose for RSS.
- Folder settings are matched by folder name, so they still find their folders
    in a browser that numbers them differently. Bookmarks are not in the file,
    so move them first with your browser's bookmark export and import. Settings
    of folders that are missing are skipped, and you are told.

### What got better

<!-- prettier-ignore -->
- New installations start with 10px rounded corners. If you already use Anew,
    your corners stay as they are.
- In the bookmark list, the arrow of a folder no longer touches the left edge
    of the highlight when you point at it.

## Version v1.3.5

Released on 2026-12-22.

### What got better

<!-- prettier-ignore -->
- When the weather can't be refreshed and the reading is over an hour old, it
    now keeps its weather icon and fades instead of showing a yellow warning.
    Point at it to see when it was taken.
- The "Animation" setting is now "Motion", with clearer choices: "Allow motion"
    and "Reduce motion".
- In dark mode, the color you see as a new tab opens now matches the page, so
    it no longer flashes a slightly different shade.
- On the RSS page, the notice that asks you to allow site access now lines up
    with the search field on the right edge.

## Version v1.3.4

Released on 2026-12-15.

### What got better

<!-- prettier-ignore -->
- The city shown with the weather now switches to the language you choose. It
    used to keep the old name.

## Version v1.3.3

Released on 2026-12-13.

### What got better

<!-- prettier-ignore -->
- Fixed the "Add folder" row in the bookmark list, whose label was cut in half
    when you pointed at it.

## Version v1.3.2

Released on 2026-12-13.

### What got better

<!-- prettier-ignore -->
- Shortened the white screen you may see when opening a new tab in dark mode.
    The dark background now shows first and the app loads after it.
- The bookmark folder select now uses the same border colors as the search
    field.

## Version v1.3.1

Released on 2026-12-09.

### Fixed two problems in the RSS post list

<!-- prettier-ignore -->
- Turn on the Unread filter even when every post is read. It now tells you
    there is nothing unread instead of staying disabled.
- Stop showing the same post twice when you bookmark different pages of the
    same site.

## Version v1.3.0

Released on 2026-12-07.

### Read RSS in Anew

<!-- prettier-ignore -->
- Choose bookmark folders as your RSS folders and read their new posts in one
    feed, newest first. The last week is grouped by day, and older posts by
    month.
- Add, move, delete, and turn on or off each RSS from the folder settings.
- View one folder at a time or only unread posts, and search posts by title,
    summary, or source.
- Mark posts as read or unread one at a time or several at once, with undo.
- Allow access to each site once and posts load right away. Posts are checked
    at most once an hour, and RSS that has not changed is not downloaded again.
- Turn RSS on or off in the settings, and choose how often posts are fetched,
    from every 30 minutes to every 12 hours.
- If you updated from an earlier version, RSS starts turned off. Turn it on
    under Tools in the settings.

### More improvements

<!-- prettier-ignore -->
- See the folders inside each folder above its bookmarks. Open one in place to
    see what is inside it, folders included, and rename or delete it from its
    menu.
- Stop requesting the unused browser search permission. Web search remains
    available through your selected search engine.
- Keep the new tab usable when a saved date format is invalid.
- Retry partially saved bookmark edits when Chrome normalizes whitespace in
    bookmark or folder titles, without creating duplicates.

## Version v1.2.1

Released on 2026-11-17.

### Introducing Anew

<!-- prettier-ignore -->
- Min is now Anew, with a new logo. Your bookmarks and saved settings stay
    available.
- Made search guidance and settings labels easier to understand.

## Version v1.2.0

Released on 2026-09-15.

### Make the new tab yours

<!-- prettier-ignore -->
- Customize folder positions and sizes, bookmark order, and display options. Collapsed folders stay collapsed when you return.
- Undo and redo bookmark edits, with guidance for duplicate addresses and save errors.
- Search bookmarks, choose a search engine, and use keyboard shortcuts to start searching or editing.
- Find weather by city or current location and choose Celsius or Fahrenheit.
- Customize fonts, text sizes, content width, and date and time display. Appearance settings also apply to other open tabs.

## Version v1.1.3

Released on 2026-08-25.

### The new tab is easier to use

<!-- prettier-ignore -->
- Find settings in the left sidebar.
- Preview where a bookmark will go as you drag it.
- Expand or collapse folders and save bookmarks in nested folders.
