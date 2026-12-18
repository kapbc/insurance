import logging
import sys
from typing import Any

import structlog


def configure_logging(level: str = "INFO") -> None:
    """配置 structlog 与标准 logging 共用的彩色控制台日志。"""

    log_level = _log_level(level)

    # 两类日志共用的字段加工步骤：这里只往 event_dict 里加/改字段，
    # 不做渲染，直到最后一步才交给 ConsoleRenderer 输出成字符串。
    shared_processors: list[Any] = [
        # 合并 request_id、conversation_id 等上下文变量
        structlog.contextvars.merge_contextvars,
        # 添加 logger 名称与日志级别
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        # 添加本地时间
        structlog.processors.TimeStamper(fmt="%Y-%m-%d %H:%M:%S", utc=False),
        # 处理 logger.info("用户 %s 登录", name) 形式的位置参数
        structlog.stdlib.PositionalArgumentsFormatter(),
        # stack_info=True 时附加调用栈
        structlog.processors.StackInfoRenderer(),
        # 把 bytes 值解码成 str，必须放在渲染器之前
        structlog.processors.UnicodeDecoder(),
    ]

    # structlog 侧：最后一步把事件交给 ProcessorFormatter，由它统一渲染。
    structlog.configure(
        processors=[
            *shared_processors,
            structlog.stdlib.ProcessorFormatter.wrap_for_formatter,
        ],
        logger_factory=structlog.stdlib.LoggerFactory(),
        wrapper_class=structlog.stdlib.BoundLogger,
        cache_logger_on_first_use=True,
    )

    # 标准 logging 侧：用同一个渲染器，保证普通 logging 日志格式一致。
    formatter = structlog.stdlib.ProcessorFormatter(
        processors=[
            structlog.stdlib.ProcessorFormatter.remove_processors_meta,
            structlog.dev.ConsoleRenderer(colors=True),
        ],
        foreign_pre_chain=shared_processors,
    )

    root_logger = logging.getLogger()
    root_logger.setLevel(log_level)
    root_logger.handlers.clear()

    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setLevel(log_level)
    console_handler.setFormatter(formatter)
    root_logger.addHandler(console_handler)


def get_logger(name: str) -> structlog.stdlib.BoundLogger:
    """获取 structlog 日志器。"""
    return structlog.get_logger(name)


def _log_level(level: str) -> int:
    """将字符串日志级别转换为 logging 常量。"""
    return getattr(logging, level.strip().upper(), logging.INFO)
