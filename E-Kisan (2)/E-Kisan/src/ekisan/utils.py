import logging
import sys
from pathlib import Path

def setup_logging(log_file: Path = None, level=logging.INFO):
    """
    Configures the root logger to log to console and optionally to a file.
    """
    handlers = [logging.StreamHandler(sys.stdout)]
    if log_file:
        log_file.parent.mkdir(parents=True, exist_ok=True)
        handlers.append(logging.FileHandler(log_file))

    logging.basicConfig(
        level=level,
        format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
        handlers=handlers
    )
    logging.info("Logging initialized.")

def get_logger(name: str):
    return logging.getLogger(name)
