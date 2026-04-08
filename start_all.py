#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
启动所有服务的主脚本
"""
import subprocess
import time
import os
import signal
import sys

def start_service(name, working_dir, command):
    """启动一个服务"""
    print(f"[*] Starting {name} in {working_dir}...")
    try:
        process = subprocess.Popen(
            command,
            cwd=working_dir,
            shell=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True
        )
        print(f"[+] {name} started with PID {process.pid}")
        return process
    except Exception as e:
        print(f"[-] Failed to start {name}: {e}")
        return None

def main():
    print("\n" + "="*60)
    print("  PDFCAD-Get Complete Service Startup")
    print("="*60 + "\n")
    
    processes = []
    
    # Start AI Service
    ai_proc = start_service(
        "AI Service (18000)",
        "D:\\PDFCAD-Get\\ai-service",
        "python main.py"
    )
    if ai_proc:
        processes.append(("AI Service", ai_proc))
    time.sleep(5)
    
    # Start Backend Mock
    backend_proc = start_service(
        "Backend Mock (8080)",
        "D:\\PDFCAD-Get\\backend",
        "python mock_server.py"
    )
    if backend_proc:
        processes.append(("Backend", backend_proc))
    time.sleep(5)
    
    # Start Frontend
    frontend_proc = start_service(
        "Frontend (5174)",
        "D:\\PDFCAD-Get\\frontend",
        "npm run dev"
    )
    if frontend_proc:
        processes.append(("Frontend", frontend_proc))
    
    print("\n" + "="*60)
    print("  Services are running!")
    print("="*60)
    print("\nAccess URLs:")
    print("  Frontend:    http://localhost:5174")
    print("  Backend API: http://localhost:8080/api")
    print("  AI Service:  http://localhost:18000/docs")
    print("\nPress Ctrl+C to stop all services...\n")
    
    # Keep services running
    try:
        while True:
            time.sleep(1)
            # Check if processes are still alive
            for name, proc in processes:
                if proc.poll() is not None:
                    print(f"[!] {name} stopped (PID {proc.pid})")
    except KeyboardInterrupt:
        print("\n\nStopping all services...")
        for name, proc in processes:
            try:
                proc.terminate()
                proc.wait(timeout=5)
                print(f"[+] {name} stopped")
            except:
                proc.kill()
                print(f"[+] {name} killed")
        sys.exit(0)

if __name__ == "__main__":
    main()
