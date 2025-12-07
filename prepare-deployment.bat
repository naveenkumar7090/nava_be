@echo off
echo 🚀 Preparing deployment package for AWS Elastic Beanstalk...

REM Create deployment directory
if exist deployment rmdir /s /q deployment
mkdir deployment

echo 📦 Copying files to deployment directory...

REM Copy essential files
copy package.json deployment\
copy server.js deployment\

REM Copy directories
xcopy /E /I config deployment\config
xcopy /E /I middleware deployment\middleware
xcopy /E /I models deployment\models
xcopy /E /I routes deployment\routes
xcopy /E /I services deployment\services
xcopy /E /I scripts deployment\scripts
xcopy /E /I .ebextensions deployment\.ebextensions

REM Copy Procfile
copy Procfile deployment\

echo ✅ Files copied successfully!
echo 📁 Deployment package ready in 'deployment' folder
echo 
echo Next steps:
echo 1. Create a ZIP file from the 'deployment' folder contents
echo 2. Upload to AWS Elastic Beanstalk via AWS Console
echo 
echo 💡 Tip: Select all files INSIDE the deployment folder, not the folder itself
pause
