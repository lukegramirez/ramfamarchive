# Ramirez family tapes

A living room for the family's home movies: a TV, a VCR, a shelf of tapes
(one per year) and a remote. Hosted on GitHub Pages. The videos themselves
are unlisted YouTube uploads.

## Files

- `index.html` is the page.
- `css/style.css` is the room, TV, cabinet and remote.
- `js/app.js` runs playback, channel mode, memories and people tags.
- `js/data.js` is the only file to edit when adding footage or people.

## Adding footage

1. Upload the video to YouTube as unlisted and copy its video id.
2. Add a line to `CLIPS` in `js/data.js` with the year, id, title, length
   and who is in it.
3. To add a person, add their name to `PEOPLE` in the same file.

## Memories and people tags

Visitors can pin a memory to a moment in a clip and tag who appears in it.
These are stored in the shared database set in `BACKEND` at the top of
`js/data.js`. While `BACKEND` is blank they are saved only in the
visitor's own browser.

## Previewing

YouTube will not play from a file opened directly. Serve the folder
(`python3 -m http.server`) or use the live GitHub Pages link.
