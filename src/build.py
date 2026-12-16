import os
s=open('shell.html').read()
d=open('data.js').read(); a=open('app.bundle.js').read()
ESC='<'+chr(92)+'/script'
d=d.replace('</script',ESC); a=a.replace('</script',ESC)
s=s.replace('<script>/*DATA*/</script>','<script>'+d+'</script>',1).replace('<script>/*APP*/</script>','<script>'+a+'</script>',1)
open('蔚藍檔案Only7_3D導覽.html','w').write(s)
print(os.path.getsize('蔚藍檔案Only7_3D導覽.html')//1024,'KB', s.count('</script>'))
