import requests
import json

# API配置
API_BASE_URL = 'http://192.168.199.182/v1'
API_KEY = 'dataset-ru6CLza4dlhGo7DBu4hAEn6H'

def create_dataset(name, description="", indexing_technique="high_quality"):
    """
    创建知识库的函数
    只使用名称和描述参数，不传递embedding_model参数
    """
    url = f"{API_BASE_URL}/datasets"
    
    headers = {
        'Authorization': f'Bearer {API_KEY}',
        'Content-Type': 'application/json'
    }
    
    # 请求体只包含名称、描述和索引技术
    payload = {
        'name': name,
        'description': description,
        'indexing_technique': indexing_technique
    }
    
    print(f"发送请求到: {url}")
    print(f"请求头: {headers}")
    print(f"请求体: {json.dumps(payload, indent=2, ensure_ascii=False)}")
    
    try:
        response = requests.post(url, headers=headers, json=payload)
        
        print(f"响应状态码: {response.status_code}")
        print(f"响应头: {dict(response.headers)}")
        
        if response.status_code == 200:
            response_data = response.json()
            print(f"响应数据: {json.dumps(response_data, indent=2, ensure_ascii=False)}")
            
            # 检查返回的embedding_model值
            embedding_model = response_data.get('embedding_model')
            print(f"\n创建的知识库embedding_model值: {embedding_model}")
            
            if embedding_model is None:
                print("embedding_model为None - 知识库未设置模型")
            elif embedding_model == 'qwen3-embedding-8b-local':
                print("embedding_model为默认值 - 后端自动设置了默认模型")
            else:
                print(f"embedding_model设置为: {embedding_model}")
                
            return response_data
        else:
            print(f"请求失败: {response.text}")
            return None
            
    except Exception as e:
        print(f"请求异常: {str(e)}")
        return None

def get_dataset(dataset_id):
    """
    获取知识库信息的函数
    """
    url = f"{API_BASE_URL}/datasets/{dataset_id}"
    
    headers = {
        'Authorization': f'Bearer {API_KEY}',
        'Content-Type': 'application/json'
    }
    
    try:
        response = requests.get(url, headers=headers)
        
        if response.status_code == 200:
            response_data = response.json()
            print(f"获取知识库信息: {json.dumps(response_data, indent=2, ensure_ascii=False)}")
            
            embedding_model = response_data.get('embedding_model')
            print(f"\n知识库embedding_model值: {embedding_model}")
            
            return response_data
        else:
            print(f"获取知识库信息失败: {response.text}")
            return None
            
    except Exception as e:
        print(f"请求异常: {str(e)}")
        return None

def main():
    import time
    timestamp = int(time.time())
    
    print("开始测试创建知识库功能\n")
    
    # 测试1: 创建一个简单的知识库
    print("=== 测试1: 创建知识库（仅提供名称和描述） ===")
    dataset1 = create_dataset(f"测试知识库1_{timestamp}", "这是一个测试知识库")
    
    if dataset1:
        dataset_id = dataset1.get('id')
        if dataset_id:
            print(f"\n=== 测试1.1: 获取创建的知识库信息 ===")
            get_dataset(dataset_id)
        else:
            print("未能获取知识库ID")
    
    print("\n" + "="*50 + "\n")
    
    # 测试2: 创建另一个知识库
    print("=== 测试2: 创建另一个知识库 ===")
    dataset2 = create_dataset(f"测试知识库2_{timestamp}", "这是另一个测试知识库", "economy")
    
    if dataset2:
        dataset_id = dataset2.get('id')
        if dataset_id:
            print(f"\n=== 测试2.1: 获取创建的知识库信息 ===")
            get_dataset(dataset_id)
        else:
            print("未能获取知识库ID")

if __name__ == "__main__":
    main()
