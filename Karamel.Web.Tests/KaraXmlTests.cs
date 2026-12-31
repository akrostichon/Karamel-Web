using System.Text.Json;
using Karamel.Web.Contracts;
using Karamel.Web.Models;

namespace Karamel.Web.Tests;

public class KaraXmlTests
{
    [Fact]
    public void LocalPairRoundTripsWithoutUploadingFileInformation()
    {
        var song = new Song
        {
            Artist = "Demo", Title = "First", MediaType = MediaType.KaraXml,
            Path = "private", Mp3FileName = "local.v2.mp3", DurationSeconds = 12
        };
        var dto = SongConverters.ConvertSongToDto(song);
        Assert.Equal("karaxml", dto.MediaType);
        var local = SongConverters.ConvertDtoToSong(dto);
        Assert.Equal(MediaType.KaraXml, local.MediaType);
        Assert.Equal(song.Mp3FileName, local.GetPrimaryFileName());

        var upload = SongConverters.ConvertSongToUploadDto(song);
        var json = JsonSerializer.SerializeToElement(upload, JsonSerializerOptions.Web);
        Assert.DoesNotContain("private", json.ToString());
        Assert.DoesNotContain("local.v2", json.ToString());
        var remote = SongConverters.ConvertJsonToSong(json);
        Assert.Equal(MediaType.KaraXml, remote.MediaType);
        Assert.Equal(12, remote.DurationSeconds);
        Assert.False(remote.IsValid());
    }
}
