#!/bin/bash
# Tennis Radar 启动脚本
# 如有 .env 文件会自动加载

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

# 安装依赖（如尚未安装）
if [ ! -d vendor ]; then
  pip install flask requests python-dotenv --target=vendor --ignore-installed -q
fi

export PYTHONPATH="$SCRIPT_DIR/vendor"

echo ""
echo "  🎾 Tennis Radar 启动中..."
echo "  访问: http://localhost:5000"
echo ""

python3 app.py
