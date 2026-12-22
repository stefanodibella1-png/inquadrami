import subprocess,wave,warnings,numpy as np,difflib,re,shutil; warnings.filterwarnings('ignore')
from piper import PiperVoice,SynthesisConfig
from faster_whisper import WhisperModel
v=PiperVoice.load('voci/it_IT-paola-medium.onnx'); m=WhisperModel('small',compute_type='int8')
J={2:('schiaccia il limone ti regalo uno sconto',['Schiaccia il limone! Ti regalo uno sconto!','Schiaccia il limone, ti regalo uno sconto!','Schiàccia il limone. Ti regalo uno sconto!']),4:('splash eccolo è tuo',['Splash! Eccolo, è tuo!','Splashh! Eccolo, è tuo!','Splàsh. Eccolo, è tuo!'])}
n=lambda s:re.sub(r'[^a-zàèéìòù ]','',s.lower()).strip()
for i,(ref,V) in J.items():
    best=(-1,)
    for t in V:
        for k,ls in enumerate((1.2,1.3,1.4)):
            with wave.open('voci/t.wav','wb') as w: v.synthesize_wav(t,w,syn_config=SynthesisConfig(length_scale=ls,noise_scale=.45,noise_w_scale=.4))
            f=f'voci/t{i}.mp3'; P=1.17
            subprocess.run(['ffmpeg','-v','error','-y','-i','voci/t.wav','-af',f'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,asetrate=22050*{P},aresample=44100,atempo={1/P*1.02:.3f},highpass=f=110,treble=g=2,loudnorm=I=-14:TP=-1,apad=pad_dur=0.05','-ar','44100','-ac','1','-b:a','80k',f])
            a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','1','-ar','16000','-'],capture_output=True).stdout,np.float32); z=np.zeros(8000,'f4'); S,_=m.transcribe(np.concatenate([z,a,z]),language='it'); S=list(S); h=' '.join(x.text for x in S); q=difflib.SequenceMatcher(None,n(h),ref).ratio()+.1*np.exp(np.mean([x.avg_logprob for x in S] or [-3]))
            if q>best[0]: best=(q,h,t,ls); shutil.copy(f,f'voci/v{i}.mp3')
    print(i,best)
