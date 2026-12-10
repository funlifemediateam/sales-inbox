# Sales inbox

Keagan's sales inbox across Facebook Marketplace, WhatsApp Web, Instagram and Yoco payment links.

Live page: https://funlifemediateam.github.io/sales-inbox/

This repo holds only the page. It contains no chats, names or payments: those stay in the
**Sales Inbox reader** Chrome add-on on Keagan's Mac, which reads the inbox lists while they're open
(read-only, it never sends or clicks anything) and hands them to this page in the same browser.

- Priorities: 1 close to paying (Yoco link unpaid or just paid), 2 needs your reply (they wrote last
  or it's unread), 3 warm (you wrote less than 4 days ago), 4 cold, 5 leave.
- A note saved on a chat wins until that person writes again.
- Backups: the page's More tab saves and restores a JSON file.
