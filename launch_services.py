#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
PDFCAD-Get 完整服务启动脚本
"""
import subprocess
import time
import os
import sys
import signal

def start_service(name, port, working_dir, command):
    """在新窗口中启动服务"""
    print(f"[*] Starting {name} on port {port}...")
    try:
        # 使用 subprocess 创建分离进程
        if sys.platform == "win32":
            # Windows 系统
            info = subprocess.STARTUPINFO()
            info.dwFlags |= subprocess.STARTF_USESHOWWINDOW
            info.wShowWindow = 1  # SW_SHOW
            
            process = subprocess.Popen(
                command,
                cwd=working_dir,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                startupinfo=info,
                creationflags=subprocess.CREATE_NEW_CONSOLE
            )
        else:
            process = subprocess.Popen(
                command,
                cwd=working_dir,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL
            )
        print(f"[+] {name} started (PID: {process.pid})")
        return process
    except Exception as e:
        print(f"[-] Failed to start {name}: {e}")
        return None

def main():
    print("\n" + "="*60)
    print("  PDFCAD-Get Complete Service Startup")
    print("="*60 + "\n")
    
    processes = []
    
    # 启动 AI Service
    ai_proc = start_service(
        "AI Service",
        18000,
        "D:\\PDFCAD-Get\\ai-service",
        ["python", "main.py"]
    )
    if ai_proc:
        processes.append(ai_proc)
    time.sleep(5)
    
    # 启动 Backend Mock
    backend_proc = start_service(
        "Backend Mock",
        8080,
        "D:\\PDFCAD-Get\\backend",
        ["python", "mock_server.py"]
    )
    if backend_proc:
        processes.append(backend_proc)
    time.sleep(5)
    
    # 启动 Frontend
    frontend_proc = start_service(
        "Frontend",
        5174,
        "D:\\PDFCAD-Get\\frontend",
        ["npm", "run", "dev"]
    )
    if frontend_proc:
        processes.append(frontend_proc)
    
    print("\n" + "="*60)
    print("  All services are starting!")
    print("="*60 + "\n")
    
    print("Access URLs:")
    print("  Frontend:    http://localhost:5174")
    print("  Backend API: http://localhost:8080/api")
    print("  AI Service:  http://localhost:18000/docs")
    print("\n" + "="*60)
    print("  Services are running. Press Ctrl+C to stop all services.")
    print("="*60 + "\n")
    
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\n\nStopping all services...")
        for proc in processes:
            try:
                proc.terminate()
                proc.wait(timeout=3)
            except:
                proc.kill()
        sys.exit(0)

if __name__ == "__main__":
    main()
