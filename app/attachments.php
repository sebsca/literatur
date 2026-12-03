<?php
declare(strict_types=1);

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

function file_kind(string $data): array
{
    if(str_starts_with($data,'%PDF-'))return ['mime'=>'application/pdf','extension'=>'pdf','inline'=>true];
    if(str_starts_with($data,"II*\0") || str_starts_with($data,"MM\0*"))return ['mime'=>'image/tiff','extension'=>'tif','inline'=>false];
    if(str_starts_with($data,"\x89PNG\r\n\x1a\n"))return ['mime'=>'image/png','extension'=>'png','inline'=>true];
    if(str_starts_with($data,"\xff\xd8\xff"))return ['mime'=>'image/jpeg','extension'=>'jpg','inline'=>true];
    if(str_starts_with($data,'GIF87a') || str_starts_with($data,'GIF89a'))return ['mime'=>'image/gif','extension'=>'gif','inline'=>true];
    if(str_starts_with($data,'RIFF') && substr($data,8,4)==='WEBP')return ['mime'=>'image/webp','extension'=>'webp','inline'=>true];
    return ['mime'=>'application/octet-stream','extension'=>'bin','inline'=>false];
}
function upload_attachments(): array
{
    $files=$_FILES['attachments']??null;
    if(!$files)return [];
    foreach(['name','error','size','tmp_name'] as $key)if(!is_array($files[$key]??null))throw new InvalidArgumentException('Ungültiger Upload.');
    if(count($files['name'])>20)throw new InvalidArgumentException('Bitte höchstens 20 Dateien auf einmal hinzufügen.');
    $uploads=[];
    foreach($files['name'] as $i=>$name) {
        $error=$files['error'][$i]??null;
        if($error===UPLOAD_ERR_NO_FILE)continue;
        if($error!==UPLOAD_ERR_OK)throw new InvalidArgumentException('Ein Anhang konnte nicht hochgeladen werden. Bitte die angezeigte Größenbegrenzung beachten.');
        if(($files['size'][$i]??0)>MAX_ATTACHMENT_BYTES)throw new InvalidArgumentException('Der Anhang darf höchstens 10 MB groß sein.');
        $tmp=$files['tmp_name'][$i]??'';
        if(!is_string($tmp) || !is_uploaded_file($tmp))throw new InvalidArgumentException('Ungültiger Upload.');
        $data=file_get_contents($tmp);
        if($data===false || $data==='')throw new InvalidArgumentException('Die Datei ist leer oder nicht lesbar.');
        if(strlen($data)>MAX_ATTACHMENT_BYTES)throw new InvalidArgumentException('Der Anhang darf höchstens 10 MB groß sein.');
        if(file_kind($data)['extension']==='bin')throw new InvalidArgumentException('Bitte ein PDF oder ein Bild im Format JPG, PNG, GIF, WebP oder TIFF auswählen.');
        if(!is_string($name))throw new InvalidArgumentException('Ungültiger Dateiname.');
        $uploads[]=['data'=>$data,'filename'=>$name];
    }
    return $uploads;
}
