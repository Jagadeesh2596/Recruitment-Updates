const express = require('express');
const cors = require('cors');
const { spawn } = require('child_process');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const cron = require('node-cron');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Database connection
const dbPath = path.join(__dirname, 'recruitment_web.db');
const db = new sqlite3.Database(dbPath);

// Helper function to run Python scripts with proper encoding
function runPythonScript(scriptArgs) {
    return new Promise((resolve, reject) => {
        const python = spawn('python', ['web_integration.py', ...scriptArgs], {
            env: { 
                ...process.env, 
                PYTHONIOENCODING: 'utf-8',
                PYTHONLEGACYWINDOWSSTDIO: '1'
            },
            stdio: ['pipe', 'pipe', 'pipe']
        });
        
        let dataString = '';
        let errorString = '';

        python.stdout.on('data', (data) => {
            dataString += data.toString('utf8');
        });

        python.stderr.on('data', (data) => {
            errorString += data.toString('utf8');
        });

        python.on('close', (code) => {
            if (code === 0) {
                try {
                    // Clean the data string in case there are any console logs mixed in
                    const lines = dataString.split('\n');
                    let jsonLine = '';
                    for (const line of lines) {
                        if (line.trim().startsWith('{')) {
                            jsonLine = line.trim();
                            break;
                        }
                    }
                    
                    if (jsonLine) {
                        const result = JSON.parse(jsonLine);
                        resolve(result);
                    } else {
                        // If no JSON found, try parsing the entire string
                        const result = JSON.parse(dataString.trim());
                        resolve(result);
                    }