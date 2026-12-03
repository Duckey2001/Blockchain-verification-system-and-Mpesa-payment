const sqlite3 = require('sqlite3');
const db = new sqlite3.Database('dev.db');

// List of users to add
const users = [
  { email: 'admin@certivert.com', password: 'admin123', role: 'admin', full_name: 'Admin User' },
  { email: 'john.doe@example.com', password: 'password123', role: 'user', full_name: 'John Doe' },
  { email: 'jane.smith@example.com', password: 'password123', role: 'user', full_name: 'Jane Smith' },
  { email: 'issuer@certivert.com', password: 'issuer123', role: 'issuer', full_name: 'Certificate Issuer' },
  { email: 'university@example.com', password: 'university123', role: 'issuer', full_name: 'University Admin' }
];

db.serialize(() => {
  // Insert each user
  const stmt = db.prepare('INSERT OR IGNORE INTO users (email, password, role, full_name) VALUES (?, ?, ?, ?)');
  
  users.forEach(user => {
    stmt.run([user.email, user.password, user.role, user.full_name]);
    console.log('Added user: ' + user.email + ' (' + user.role + ')');
  });
  
  stmt.finalize();
  
  // Display all users
  db.all('SELECT id, email, role, full_name FROM users', [], (err, rows) => {
    if (err) {
      console.error('Error:', err);
    } else {
      console.log('\n=== Current users in database ===');
      rows.forEach(row => {
        console.log('ID: ' + row.id + ' | Email: ' + row.email + ' | Role: ' + row.role + ' | Name: ' + row.full_name);
      });
    }
    db.close();
  });
});