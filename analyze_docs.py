#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
分析指定目录下所有文档文件的脚本
"""

import os
import re
from pathlib import Path
from collections import Counter
import json

def analyze_doc_files():
    """分析指定目录下所有文档文件"""
    # 指定要分析的目录
    dirs_to_analyze = ["数据集", "文档"]
    
    # 查找所有文档文件
    doc_files = []
    for dir_name in dirs_to_analyze:
        dir_path = Path(dir_name)
        if dir_path.exists():
            for root, dirs, files in os.walk(dir_path):
                for file in files:
                    if file.endswith(('.md', '.txt', '.pdf', '.docx', '.xlsx', '.csv', '.py', '.js', '.html', '.css')):
                        doc_files.append(Path(root) / file)
    
    print(f"找到 {len(doc_files)} 个文档文件")
    
    # 分析每个文件
    analysis_results = []
    total_stats = {
        "total_files": len(doc_files),
        "total_lines": 0,
        "total_words": 0,
        "total_chars": 0,
        "file_types": Counter(),
        "keywords": Counter(),
        "apis": []
    }
    
    for file_path in doc_files:
        try:
            # 根据文件类型决定如何读取
            if file_path.suffix.lower() in ['.pdf']:
                # 对于PDF文件，我们只是记录其存在
                content = f"[PDF文件: {file_path.name}]"
                lines = 1
                words = 0
                chars = len(content)
            elif file_path.suffix.lower() in ['.docx']:
                # 对于Word文档，我们只是记录其存在
                content = f"[Word文档: {file_path.name}]"
                lines = 1
                words = 0
                chars = len(content)
            elif file_path.suffix.lower() in ['.xlsx', '.csv']:
                # 对于Excel和CSV文件，我们只是记录其存在
                content = f"[电子表格: {file_path.name}]"
                lines = 1
                words = 0
                chars = len(content)
            else:
                # 对于文本文件，读取内容
                with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                    content = f.read()
                
                lines = content.split('\n')
                words = re.findall(r'\b\w+\b', content)
                chars = len(content)
            
            # 基本统计
            file_ext = file_path.suffix.lower()
            total_stats["file_types"][file_ext] += 1
            
            # 提取标题（如果是文本文件）
            title = file_path.name
            if file_ext in ['.md', '.txt', '.py', '.js', '.html', '.css']:
                title_match = re.search(r'^#\s+(.+)$', content, re.MULTILINE)
                if title_match:
                    title = title_match.group(1).strip()
                else:
                    # 尝试其他标题格式
                    alt_title_match = re.search(r'<title>(.+?)</title>', content, re.IGNORECASE)
                    if alt_title_match:
                        title = alt_title_match.group(1).strip()
            
            # 提取API相关信息（如果存在）
            api_info = {
                "file": str(file_path),
                "title": title,
                "lines": len(lines) if 'lines' in locals() else 1,
                "words": len(words) if 'words' in locals() else 0,
                "chars": chars,
                "file_type": file_ext
            }
            
            # 分析内容类型
            if "数据集" in str(file_path):
                total_stats["file_types"]["数据集文件"] += 1
            if "文档" in str(file_path):
                total_stats["file_types"]["文档文件"] += 1
            
            # 提取关键词
            keywords = re.findall(r'\b(API|OpenAPI|知识库|数据集|文档|段落|索引|嵌入|模型|检索|高质量|经济|通用模式|父子分块|分段|重叠|词嵌入|文档块)\b', content)
            for kw in keywords:
                total_stats["keywords"][kw] += 1
            
            analysis_results.append(api_info)
            total_stats["total_lines"] += len(lines) if 'lines' in locals() else 1
            total_stats["total_words"] += len(words) if 'words' in locals() else 0
            total_stats["total_chars"] += chars
            
            # 检查API相关模式
            if re.search(r'GET|POST|PUT|DELETE|PATCH', content, re.IGNORECASE):
                total_stats["apis"].append({
                    "method": re.search(r'(GET|POST|PUT|DELETE|PATCH)', content, re.IGNORECASE).group(1).upper(),
                    "file": str(file_path),
                    "title": title
                })
                
        except Exception as e:
            print(f"分析文件 {file_path} 时出错: {e}")
    
    return analysis_results, total_stats

def generate_report(analysis_results, total_stats):
    """生成分析报告"""
    report = []
    report.append("=" * 80)
    report.append("文档手册分析报告")
    report.append("=" * 80)
    report.append(f"\n总文件数: {total_stats['total_files']}")
    report.append(f"总行数: {total_stats['total_lines']:,}")
    report.append(f"总字数: {total_stats['total_words']:,}")
    report.append(f"总字符数: {total_stats['total_chars']:,}")
    
    report.append("\n" + "-" * 80)
    report.append("文件类型分布:")
    for file_type, count in total_stats["file_types"].most_common():
        report.append(f"  {file_type}: {count} 个文件 ({count/total_stats['total_files']*100:.1f}%)")
    
    report.append("\n" + "-" * 80)
    report.append("关键词统计:")
    for keyword, count in total_stats["keywords"].most_common(10):
        report.append(f"  {keyword}: {count} 次")
    
    report.append("\n" + "-" * 80)
    report.append("API相关文件概览:")
    
    # 按方法分组
    methods = {}
    for api in total_stats["apis"]:
        method = api["method"]
        if method not in methods:
            methods[method] = []
        methods[method].append(api)
    
    for method in sorted(methods.keys()):
        report.append(f"\n  {method} 方法 ({len(methods[method])} 个文件):")
        for api in methods[method]:
            report.append(f"    {api['file']} - {api['title']}")
    
    report.append("\n" + "-" * 80)
    report.append("详细文件列表:")
    report.append(f"{'文件路径':<50} {'标题':<30} {'行数':<8} {'字数':<8} {'字符数':<10}")
    report.append("-" * 100)
    
    for result in sorted(analysis_results, key=lambda x: x["file"]):
        report.append(f"{result['file'][:48]:<50} {result['title'][:28]:<30} {result['lines']:<8} "
                     f"{result['words']:<8} {result['chars']:<10}")
    
    return "\n".join(report)

def save_analysis_to_json(analysis_results, total_stats):
    """保存分析结果到JSON文件"""
    output = {
        "summary": {
            "total_files": total_stats["total_files"],
            "total_lines": total_stats["total_lines"],
            "total_words": total_stats["total_words"],
            "total_chars": total_stats["total_chars"],
            "file_types": dict(total_stats["file_types"]),
            "top_keywords": dict(total_stats["keywords"].most_common(20))
        },
        "files": analysis_results,
        "apis": total_stats["apis"]
    }
    
    with open("doc_analysis.json", "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)
    
    print("分析结果已保存到 doc_analysis.json")

if __name__ == "__main__":
    print("开始分析文档手册...")
    analysis_results, total_stats = analyze_doc_files()
    
    report = generate_report(analysis_results, total_stats)
    print(report)
    
    # 保存详细分析结果
    save_analysis_to_json(analysis_results, total_stats)
    
    # 将报告保存到文件
    with open("doc_analysis_report.txt", "w", encoding="utf-8") as f:
        f.write(report)
    
    print("\n分析报告已保存到 doc_analysis_report.txt")
