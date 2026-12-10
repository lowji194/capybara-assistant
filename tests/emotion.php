<?php
declare(strict_types=1);
require __DIR__.'/../server/emotion.php';
function check(bool $ok,string $s):void { if(!$ok)throw new RuntimeException($s);echo "PASS $s\n"; }
$p=new CapybaraEmotionPrefix();
check($p->push('Xin')['text']==='Xin','ordinary text begins streaming immediately');
check($p->push(' chào')['text']===' chào','ordinary stream remains unchanged');
$p=new CapybaraEmotionPrefix();
check($p->push('[[CAPY_EM')['text']==='','fragmented marker held');
check($p->push('OTION:happy')['text']==='','incomplete allowed marker held');
$r=$p->push("]]\nXin chào");
check($r===['text'=>'Xin chào','emotion'=>'happy'],'allowed emotion extracted from fragmented stream');
$p=new CapybaraEmotionPrefix();
$r=$p->push('[[CAPY_EMOTION:unknown]]');
check($r===['text'=>'','emotion'=>null]&&$p->push("\nText")['text']==='Text','unknown emotion ignored and split newline stripped');
$p=new CapybaraEmotionPrefix();
check($p->push('[[CAPY_EMOTION:')===['text'=>'','emotion'=>null]&&$p->push('',true)['text']==='[[CAPY_EMOTION:','incomplete marker finishes safely');
$p=new CapybaraEmotionPrefix();
$r=$p->push("\n[[CAPY_EMOTION:sad]]\r\nThật tiếc.");
check($r===['text'=>'Thật tiếc.','emotion'=>'sad'],'valid whitespace and CRLF handled');
$p=new CapybaraEmotionPrefix();
check($p->push('[[CAPY_EMOTION:'.str_repeat('a',90))['text']!=='','prefix buffer bounded');
