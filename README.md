# TMD Web Snipes — prototype

A clickable, working prototype of TMD Web Snipes, built from the **User Facing** hi-fi screens in the
[TMD Web Snipes Figma file](https://www.figma.com/design/lcVTyMlbFpFF1YmqBveQrO/TMD-Web-Snipes).
It's plain HTML, CSS and JavaScript with no build step and no server code. Everything you do (accounts,
uploads, likes, comments, profile edits) is saved in your browser's localStorage.

## Run it

Any static server works. From this folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. You can also double-click `index.html`, but the photo downloads work best from a server.

**Getting in:** sign up with any `@umich.edu` email and a password of 6+ characters. If the uniqname matches someone
already in the designs (for example `emdong@umich.edu`), you take over that person's snipes and photo. The setup
screen starts blank apart from your email and uniqname.

To reset everything, clear this site's data in your browser, or run `localStorage.clear()` in the console.

## What works

| Screen | Behaviour |
| --- | --- |
| 01 Sign up / Log in | Requires a umich.edu email and a password of 6+ characters. Log in checks the saved account. |
| 02 Profile setup | Email and uniqname are filled in from sign-up. Team and year are required, and the year must look like `F26`. |
| 03 Landing | Greets you by first name. Top 9 snipers use shared ranks for ties (1, 2, 3, 4, 5, 5, 7, 7, 9). Today shows only snipes posted today. |
| 04 Upload pop-up | The name field suggests members as you type (arrow keys and Enter work). Drag and drop or browse for a JPG/PNG, add an optional caption, and close with X, Esc or a click outside. |
| 05 Submitted pop-up | +1 point. Shows how many times the target has been sniped and your new total. The leaderboard, team bar, profile and feeds all update. |
| 06 Leaderboard | Team points are the sum of their members' snipes. Bar length scales with points and grows on load. Click a bar to open its member list, and your own team starts open. The page also updates live when another tab posts a snipe. |
| 07 Gallery | Multi-select semester filter, search by sniper or target name, and Load more (9 at a time). |
| 08 Profile (self) | Camera button changes your photo. Save stays gray until a field changes. Activity stats and My snipes come from real data. Log out is here too. |
| 09 Profile (other) | Opens from any profile picture or name. Shows team and join-semester tags, a semester filter, and Snipes / Sniped chips (either or both). |
| 10 Snipe detail | Opens from any photo or comment icon. Previous/next post (also arrow keys), download, close, likeable comments, an emoji picker, and posting a comment. |

Hearts, comment icons and download icons work on every snipe card.

## Files

- `index.html`: the page shell
- `css/styles.css`: styles and tokens from the Figma file (navy `#374567`, Lora and Open Sans)
- `js/data.js`: seed members, teams and photos from the designs
- `js/store.js`: local state (localStorage) plus ranking and points logic
- `js/app.js`: routes, screens and interactions
- `assets/`: images and icons exported from Figma, plus Lora and Open Sans (SIL OFL, licenses included)

## Notes and assumptions

- The designs don't define how points add up across a team. Here, team points are the sum of members' snipes, and the seeded numbers reproduce the totals in the design (83, 83, 41, 40, 18, 6).
- "Snipes this semester" uses each member's total from the designs, plus anything uploaded in this browser.
- Email and uniqname are read-only on the profile because they identify the account.
- Hi-fi frames 08 (unsaved changes) and 09 show placeholder tiles. The prototype fills them with that person's actual snipes.
