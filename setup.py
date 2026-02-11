from setuptools import setup, find_packages

setup(
    name="launchvid",
    version="0.1.0",
    packages=find_packages(),
    install_requires=[
        "typer[all]>=0.9.0",
        "anthropic>=0.40.0",
        "elevenlabs>=1.0.0",
        "playwright>=1.40.0",
        "librosa>=0.10.0",
        "soundfile>=0.12.0",
        "httpx>=0.25.0",
        "pydantic>=2.0",
        "rich>=13.0",
        "python-dotenv>=1.0.0",
        "Pillow>=10.0",
    ],
    entry_points={
        "console_scripts": [
            "launchvid=cli:app",
        ],
    },
    python_requires=">=3.10",
)
