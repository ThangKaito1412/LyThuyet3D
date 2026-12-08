import re,json
s=open('src/signdata.js').read()
st=re.search(r'SD\s*=\s*',s).end(); SD,_=json.JSONDecoder().raw_decode(s[st:])
q=json.load(open('data/questions500.json'))
X={}
for n in range(451,486):
    d=SD[str(n)]; names=d['names'] or []; ok=d['ok'] or []
    w='Vạch' if not d['imgs'] else 'Biển'
    good=[f"{w} {i+1} ({names[i]})" for i in range(len(ok)) if ok[i] and i<len(names)]
    ci=[i for i,o in enumerate(q[n-1]['options']) if o['isCorrect']][0]
    why=('Đúng: '+'; '.join(good)+'.') if good else 'Theo đáp án bộ 600 câu: '+q[n-1]['options'][ci]['text']
    others=[f"{i+1}: {names[i]}" for i in range(min(len(ok),len(names))) if not ok[i]]
    if others: why+=' Các hình còn lại: '+'; '.join(others)+'.'
    X[n]=(d['title'],why,'Nhìn kỹ hình biển/vạch và xem xe chạy tương ứng.')
M={
486:("Đèn mũi tên: chỉ hướng phải xanh, trái và thẳng đỏ.","Mũi tên xanh cho hướng nào thì chỉ xe đi hướng đó được đi. Chỉ có mũi tên rẽ phải xanh nên chỉ xe con (rẽ phải) đi đúng; xe khách rẽ trái và xe tải đi thẳng gặp đèn đỏ phải dừng.","Mũi tên xanh hướng nào, chỉ xe hướng đó đi."),
487:("Bốn xe vào nút giao, biển nhường đường và đường ưu tiên.","Theo đáp án bộ 600 câu: xe tải → xe mô tô → xe khách → xe con (xe con gặp biển nhường đường nên đi sau cùng).","Biển nhường đường → đi cuối; đường ưu tiên → đi trước."),
488:("Xe công an làm nhiệm vụ vào nút giao cùng ba xe khác.","Xe ưu tiên đang làm nhiệm vụ khẩn cấp đi trước; sau đó theo đáp án bộ 600 câu: xe con → xe tải → xe khách.","Xe ưu tiên đi trước."),
489:("Xe công an làm nhiệm vụ, ba xe còn lại chờ.","Xe công an đang làm nhiệm vụ đi trước, sau đó xe tải → xe khách → xe con theo đáp án bộ 600 câu.","Xe ưu tiên đi trước."),
490:("Ba xe vào nút giao không có biển.","Thứ tự đúng theo đáp án bộ 600 câu: xe mô tô → xe con → xe tải.","Nơi giao nhau: nhường xe bên phải."),
491:("Xe tải trong vòng xuyến, xe con chờ ở lối vào.","Tại vòng xuyến, xe đã ở trong vòng xuyến được đi trước; xe con ở lối vào phải nhường.","Vòng xuyến: xe trong vòng đi trước."),
492:("Xe mô tô gặp biển STOP, xe con đi thẳng.","Gặp biển STOP phải dừng hẳn, quan sát rồi nhường đường; xe con được đi trước.","STOP = dừng hẳn, nhường."),
493:("Xe cứu thương trong hàng xe qua nút giao.","Thứ tự theo đáp án bộ 600 câu: xe con (A) → xe cứu thương → xe con (B).","Theo đáp án bộ 600 câu."),
494:("Xe chữa cháy và xe cứu thương làm nhiệm vụ.","Thứ tự: xe chữa cháy → xe cứu thương → xe con.","Chữa cháy → cứu thương → xe thường."),
495:("Xe cứu thương và xe mô tô cùng vào nút giao.","Xe cứu thương đi làm nhiệm vụ cấp cứu được đi trước.","Xe cấp cứu đi trước."),
496:("Ba xe vào nút giao có biển nhường đường.","Xe khách gặp biển nhường đường nên phải nhường và đi cuối cùng.","Nhường đường → đi sau."),
497:("Xe tải và xe con ở nút giao có biển nhường đường.","Xe con phải nhường đường cho xe tải.","Gặp biển nhường → nhường."),
498:("Xe chữa cháy và xe công an vào nút giao.","Xe chữa cháy đi làm nhiệm vụ chữa cháy được đi trước.","Xe chữa cháy đi trước."),
499:("Đèn xanh cho xe con và xe khách, đèn đỏ cho xe mô tô.","Xe con và xe khách được đi khi đèn xanh; xe mô tô gặp đèn đỏ phải dừng.","Đèn xanh đi, đèn đỏ dừng."),
500:("Đèn mũi tên xanh cho hướng thẳng và hướng phải.","Mũi tên xanh cho hướng thẳng và rẽ phải nên xe con và xe tải được đi; xe khách rẽ trái dừng.","Mũi tên xanh hướng nào, xe hướng đó đi."),
}
X.update(M); open('x10.py','w').write('X10='+repr(X)+'\n'); print(len(X))
