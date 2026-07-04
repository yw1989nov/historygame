"""
帝國興衰錄 - 歷史模擬遊戲後端
FastAPI + DeepSeek API integration
"""

import json
import os
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from openai import AsyncOpenAI
from pydantic import BaseModel, Field

from prompts import INIT_PROMPT, NEXT_TURN_PROMPT

# ============================================================
# 載入 .env 檔案（包含 DEEPSEEK_API_KEY）
load_dotenv()

# FastAPI 應用初始化
# ============================================================
app = FastAPI(
    title="帝國興衰錄 API",
    description="AI 歷史模擬遊戲後端服務",
    version="1.0.0",
)

# CORS — 允許所有來源（方便本地開發與手機測試）
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============================================================
# DeepSeek API 客戶端初始化
# ============================================================
DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY")
DEEPSEEK_BASE_URL = "https://api.deepseek.com/v1"
DEEPSEEK_MODEL = "deepseek-chat"

client = AsyncOpenAI(
    api_key=DEEPSEEK_API_KEY,
    base_url=DEEPSEEK_BASE_URL,
)


# ============================================================
# Pydantic 請求/回應模型
# ============================================================

class InitRequest(BaseModel):
    """遊戲初始化請求"""
    name: str = Field(..., min_length=1, max_length=20, description="角色姓名")
    title: str = Field(..., min_length=1, max_length=30, description="角色稱號")
    difficulty: str = Field(
        default="normal",
        pattern="^(easy|normal|hard)$",
        description="難易度: easy / normal / hard",
    )
    background: str = Field(
        ..., min_length=10, max_length=500, description="角色背景介紹"
    )


class ChoiceData(BaseModel):
    """玩家選擇的選項"""
    choice_id: str = Field(..., description="選擇的選項 id")
    choice_text: str = Field(..., description="選擇的選項文字")
    custom_input: Optional[str] = Field(
        default=None, description="玩家自訂輸入的內容（可選）"
    )


class NextTurnRequest(BaseModel):
    """下一回合推進請求"""
    character: dict = Field(..., description="當前角色完整狀態")
    current_stats: dict = Field(..., description="當前各項數值")
    event_history: list = Field(
        ..., description="歷史抉擇紀錄陣列（含最新一回合）"
    )
    player_choice: ChoiceData = Field(..., description="玩家本回合的選擇")
    turn: int = Field(..., ge=1, description="當前回合數（從 1 開始）")


# ============================================================
# 輔助函式：呼叫 DeepSeek API 並解析 JSON 回應
# ============================================================

async def call_deepseek_and_parse(system_prompt: str, user_message: str) -> dict:
    """
    向 DeepSeek API 發送請求，並強制解析回應為 JSON。
    如果 API 回傳非 JSON 格式，會持續重試直到取得可用 JSON。
    """
    max_retries = 3
    last_error = None

    for attempt in range(max_retries):
        try:
            response = await client.chat.completions.create(
                model=DEEPSEEK_MODEL,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_message},
                ],
                temperature=0.8,
                max_tokens=4096,
                stream=False,
            )

            raw_content = response.choices[0].message.content.strip()

            # 嘗試解析 JSON
            # 先嘗試直接解析
            try:
                parsed = json.loads(raw_content)
                return parsed
            except json.JSONDecodeError:
                pass

            # 嘗試移除可能的 Markdown 程式碼區塊標記
            cleaned = raw_content
            if cleaned.startswith("```"):
                # 移除開頭的 ```json 或 ```
                lines = cleaned.split("\n")
                # 跳過第一行（```json 或 ```）
                start = 1 if lines[0].startswith("```") else 0
                # 找到結尾的 ```
                end = len(lines)
                for i in range(start, len(lines)):
                    if lines[i].strip() == "```":
                        end = i
                        break
                cleaned = "\n".join(lines[start:end]).strip()

            try:
                parsed = json.loads(cleaned)
                return parsed
            except json.JSONDecodeError as e:
                last_error = f"JSON 解析失敗 (嘗試 {attempt + 1}/{max_retries}): {e}"
                continue

        except Exception as e:
            last_error = f"API 呼叫失敗 (嘗試 {attempt + 1}/{max_retries}): {str(e)}"
            continue

    raise HTTPException(
        status_code=502,
        detail=f"AI 回應解析失敗: {last_error}",
    )


def build_init_user_message(request: InitRequest) -> str:
    """建構初始化請求的使用者訊息"""
    return f"""
請為以下角色建立人物卡並生成開局事件。

姓名：{request.name}
稱號：{request.title}
難易度：{request.difficulty}
背景介紹：{request.background}

請根據上述資訊，判斷角色的歷史職業定位，生成專屬的核心數值與第一個歷史事件。
"""


def build_next_turn_user_message(request: NextTurnRequest) -> str:
    """建構下一回合推進的使用者訊息"""
    history_str = json.dumps(request.event_history, ensure_ascii=False, indent=2)
    stats_str = json.dumps(request.current_stats, ensure_ascii=False, indent=2)

    choice_info = f"選擇的選項：{request.player_choice.choice_text} (id: {request.player_choice.choice_id})"
    if request.player_choice.custom_input:
        choice_info += f"\n自訂輸入：{request.player_choice.custom_input}"

    return f"""
第 {request.turn} 回合推進。

當前角色狀態：
{json.dumps(request.character, ensure_ascii=False, indent=2)}

當前數值：
{stats_str}

過往決策紀錄：
{history_str}

{choice_info}

請根據以上資訊，更新角色數值，生成下一回合的歷史事件與敘事。
"""


# ============================================================
# API 路由
# ============================================================

@app.get("/")
async def root():
    """健康檢查端點"""
    return {
        "service": "帝國興衰錄 - 歷史模擬遊戲後端",
        "status": "running",
        "version": "1.0.0",
    }


@app.post("/api/init")
async def initialize_game(request: InitRequest):
    """
    遊戲初始化端點

    接收玩家輸入的開局表單（姓名、稱號、難易度、背景），
    交由 DeepSeek AI 判斷角色職業、生成核心數值與開局事件。
    """
    # 檢查 API Key 是否已設定
    if not DEEPSEEK_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="DEEPSEEK_API_KEY 未設定。請在 .env 檔案中設定 DEEPSEEK_API_KEY=your_key_here",
        )

    user_message = build_init_user_message(request)
    result = await call_deepseek_and_parse(INIT_PROMPT, user_message)

    # 確保回應中包含必要欄位
    if "character" not in result:
        raise HTTPException(
            status_code=502,
            detail="AI 回應缺少 character 欄位",
        )
    if "event" not in result:
        raise HTTPException(
            status_code=502,
            detail="AI 回應缺少 event 欄位",
        )

    # 確保 health 存在
    if "health" not in result["character"].get("stats", {}):
        raise HTTPException(
            status_code=502,
            detail="AI 回應缺少 health 核心數值",
        )

    return result


@app.post("/api/next-turn")
async def next_turn(request: NextTurnRequest):
    """
    下一回合推進端點

    接收當前角色狀態、數值、歷史抉擇紀錄與玩家最新選擇，
    交由 DeepSeek AI 更新數值並生成下一回合事件。
    """
    if not DEEPSEEK_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="DEEPSEEK_API_KEY 未設定。請在 .env 檔案中設定 DEEPSEEK_API_KEY=your_key_here",
        )

    user_message = build_next_turn_user_message(request)
    result = await call_deepseek_and_parse(NEXT_TURN_PROMPT, user_message)

    # 確保回應中包含必要欄位
    if "stats_update" not in result:
        raise HTTPException(
            status_code=502,
            detail="AI 回應缺少 stats_update 欄位",
        )
    if "event" not in result:
        raise HTTPException(
            status_code=502,
            detail="AI 回應缺少 event 欄位",
        )

    return result


# ============================================================
# 啟動點
# ============================================================

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
    )