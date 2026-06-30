import sqlite3
conn = sqlite3.connect('instance/bourse.db')
conn.execute("DELETE FROM users WHERE email = 'nadirmouradi77@gmail.com'")
conn.commit()
conn.close()
print('done')