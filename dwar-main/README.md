new way to debug

demon target 
step:1
 adb -s RZCY70KVY5M reverse tcp:8081 tcp:8081
 adb -s HNQ02JDR reverse tcp:8081 tcp:8081

 npx react-native start --port=8081


step:2
cd android    
./gradlew assembleDebug   
./gradlew assembleRelease  

step:3 
adb -s RZCY70KVY5M install -r app/build/outputs/apk/debug/app-debug.apk
adb -s HNQ02JDR install -r app/build/outputs/apk/debug/app-debug.apk


tab 
adb -s 52004a9afea764cf install -r app/build/outputs/apk/debug/app-debug.apk


adb -s RZCY70KVY5M shell input keyevent 82
adb -s HNQ02JDR shell input keyevent 82
step:4
  
 adb -s RZCY70KVY5M reverse tcp:8082 tcp:8082


npx react-native start --port=8082










